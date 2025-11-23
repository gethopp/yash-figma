import { useState, useEffect, useRef, useMemo } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import * as themes from "react-syntax-highlighter/dist/esm/styles/prism";
import { Button } from "./components/ui/button";
import { Textarea } from "./components/ui/textarea";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import logo from "../../assets/LogoFull.png";

// Create a list of themes from the imported object
const themeList = Object.keys(themes)
  .map((key) => ({
    value: key,
    label: key,
    style: (themes as any)[key],
  }))
  .sort((a, b) => a.label.localeCompare(b.label));

interface Token {
  start: number;
  end: number;
  color?: string;
  style?: any;
}

function App() {
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState("typescript");
  const [fonts, setFonts] = useState<string[]>([]);
  const [selectedFont, setSelectedFont] = useState("Inter");
  const [selectedThemeName, setSelectedThemeName] = useState("atomDark");
  const [showLineNumbers, setShowLineNumbers] = useState(false);

  const [openTheme, setOpenTheme] = useState(false);
  const [openFont, setOpenFont] = useState(false);
  const [openLanguage, setOpenLanguage] = useState(false);

  const tokensRef = useRef<Token[]>([]);

  // Computed theme style
  const selectedTheme = useMemo(() => {
    const theme = themeList.find((t) => t.value === selectedThemeName);
    return theme ? theme.style : themes.vscDarkPlus;
  }, [selectedThemeName]);

  useEffect(() => {
    // Listen for messages from Figma
    window.onmessage = (event) => {
      const msg = event.data.pluginMessage;
      if (msg.type === "load-fonts") {
        setFonts(msg.fonts);
        if (msg.fonts.length > 0 && !msg.fonts.includes(selectedFont)) {
          if (msg.fonts.includes("Inter")) setSelectedFont("Inter");
          else setSelectedFont(msg.fonts[0]);
        }
      }
    };

    // Request fonts
    parent.postMessage({ pluginMessage: { type: "get-fonts" } }, "*");
  }, []);

  // Dynamic Font Loader for Preview
  useEffect(() => {
    if (!selectedFont || selectedFont === "Inter") return;

    const linkId = "dynamic-font-loader";
    let link = document.getElementById(linkId) as HTMLLinkElement;

    if (!link) {
      link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }

    // Attempt to load from Google Fonts
    // Replace spaces with +
    const fontName = selectedFont.replace(/ /g, "+");
    link.href = `https://fonts.googleapis.com/css2?family=${fontName}&display=swap`;
  }, [selectedFont]);

  const handlePasteToFigma = () => {
    parent.postMessage(
      {
        pluginMessage: {
          type: "paste-to-figma",
          code,
          language,
          font: selectedFont,
          tokens: tokensRef.current,
          showLineNumbers,
          // We can send theme background/foreground colors if we want to set defaults
          // but the token extraction handles per-character color.
          // We might need background color for the frame.
          themeBg:
            selectedTheme['pre[class*="language-"]']?.background || "#1e1e1e",
          themeFg:
            selectedTheme['code[class*="language-"]']?.color || "#d4d4d4",
        },
      },
      "*"
    );
  };

  // Renderer specifically for capturing tokens
  const tokenCapturer = ({ rows, stylesheet, useInlineStyles }: any) => {
    const newTokens: Token[] = [];
    let currentIndex = 0;

    const traverse = (nodes: any[], parentStyle: any = {}) => {
      for (const node of nodes) {
        if (node.type === "text") {
          const text = node.value;
          const length = text.length;

          // Check if we have color in parentStyle
          if (parentStyle.color) {
            newTokens.push({
              start: currentIndex,
              end: currentIndex + length,
              color: parentStyle.color,
              style: parentStyle,
            });
          }
          currentIndex += length;
        } else if (node.type === "element") {
          let style = { ...parentStyle };

          // Resolve class names to styles from stylesheet
          if (node.properties && node.properties.className) {
            for (const cls of node.properties.className) {
              if (stylesheet[cls]) {
                style = { ...style, ...stylesheet[cls] };
              }
            }
          }
          // Apply inline styles
          if (useInlineStyles && node.properties && node.properties.style) {
            style = { ...style, ...node.properties.style };
          }

          traverse(node.children, style);
        }
      }
    };

    traverse(rows);
    tokensRef.current = newTokens;

    // We don't need to render anything for this hidden highlighter
    return null;
  };

  return (
    <div className="p-4 flex flex-col gap-4 h-full bg-white text-slate-950">
      <img
        src={logo}
        alt="YASH - Code Syntax Highlighter"
        className="h-12 max-w-min mb-3"
      />

      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <div className="w-1/2">
            <Popover open={openLanguage} onOpenChange={setOpenLanguage}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={openLanguage}
                  className="w-full justify-between"
                >
                  {language || "Select language..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-[--radix-popover-trigger-width] p-0"
                align="start"
              >
                <Command className="h-auto">
                  <CommandInput placeholder="Search language..." />
                  <CommandList className="max-h-[300px] overflow-y-auto">
                    <CommandEmpty>No language found.</CommandEmpty>
                    <CommandGroup>
                      {SyntaxHighlighter.supportedLanguages.map((lang) => (
                        <CommandItem
                          key={lang}
                          value={lang}
                          onSelect={(currentValue) => {
                            setLanguage(currentValue);
                            setOpenLanguage(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              language === lang ? "opacity-100" : "opacity-0"
                            )}
                          />
                          {lang}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Theme Picker with Search */}
          <div className="w-1/2">
            <Popover open={openTheme} onOpenChange={setOpenTheme}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={openTheme}
                  className="w-full justify-between"
                >
                  {selectedThemeName || "Select theme..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-[--radix-popover-trigger-width] p-0"
                align="start"
              >
                <Command className="h-auto">
                  <CommandInput placeholder="Search theme..." />
                  <CommandList className="max-h-[300px] overflow-y-auto">
                    <CommandEmpty>No theme found.</CommandEmpty>
                    <CommandGroup>
                      {themeList.map((theme) => (
                        <CommandItem
                          key={theme.value}
                          value={theme.value}
                          onSelect={(currentValue) => {
                            const original = themeList.find(
                              (t) =>
                                t.value.toLowerCase() ===
                                currentValue.toLowerCase()
                            );
                            if (original) {
                              setSelectedThemeName(
                                original.value === selectedThemeName
                                  ? ""
                                  : original.value
                              );
                            }
                            setOpenTheme(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedThemeName === theme.value
                                ? "opacity-100"
                                : "opacity-0"
                            )}
                          />
                          {theme.label}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* Font Picker with Search */}
        <div className="w-full">
          <Popover open={openFont} onOpenChange={setOpenFont}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={openFont}
                className="w-full justify-between"
              >
                {selectedFont || "Select font..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-[--radix-popover-trigger-width] p-0"
              align="start"
            >
              <Command className="h-auto">
                <CommandInput placeholder="Search font..." />
                <CommandList className="max-h-[300px] overflow-y-auto">
                  <CommandEmpty>No font found.</CommandEmpty>
                  <CommandGroup>
                    {fonts.map((font) => (
                      <CommandItem
                        key={font}
                        value={font}
                        onSelect={(currentValue) => {
                          const original =
                            fonts.find(
                              (f) =>
                                f.toLowerCase() === currentValue.toLowerCase()
                            ) || currentValue;
                          setSelectedFont(original);
                          setOpenFont(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            selectedFont === font ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {font}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        <div className="flex items-center space-x-2">
          <Checkbox
            id="line-numbers"
            checked={showLineNumbers}
            onCheckedChange={(checked) => setShowLineNumbers(checked === true)}
          />
          <label
            htmlFor="line-numbers"
            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
          >
            Show line numbers
          </label>
        </div>
      </div>

      <div className="flex flex-1 gap-4 min-h-0">
        <Textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Paste your code here..."
          className="flex-1 font-mono text-sm h-full resize-none"
          style={{ fontFamily: selectedFont }}
        />

        <div
          className="flex-1 border rounded overflow-hidden overflow-y-auto relative text-[12px]"
          style={{
            fontFamily: selectedFont,
            backgroundColor:
              selectedTheme['pre[class*="language-"]']?.background || "#1e1e1e",
          }}
        >
          <SyntaxHighlighter
            language={language}
            style={selectedTheme}
            customStyle={{
              margin: 0,
              borderRadius: 0,
              fontSize: "12px",
              fontFamily: selectedFont,
            }}
            codeTagProps={{ style: { fontFamily: selectedFont } }}
            showLineNumbers={showLineNumbers}
            wrapLines={true}
          >
            {code || " "}
          </SyntaxHighlighter>
        </div>
      </div>

      {/* Hidden SyntaxHighlighter for Token Extraction */}
      <div className="hidden">
        <SyntaxHighlighter
          language={language}
          style={selectedTheme}
          showLineNumbers={false} // ALWAYS false for token extraction
          renderer={tokenCapturer}
        >
          {code || " "}
        </SyntaxHighlighter>
      </div>

      <Button onClick={handlePasteToFigma}>Paste to Figma</Button>
    </div>
  );
}

export default App;
