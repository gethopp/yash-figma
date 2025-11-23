import Color from "color";

figma.showUI(__html__, { width: 800, height: 600 });

figma.ui.onmessage = async (msg) => {
  if (msg.type === "get-fonts") {
    try {
      const availableFonts = await figma.listAvailableFontsAsync();
      const fontNames = availableFonts.map((f) => f.fontName.family);
      const uniqueFonts = [...new Set(fontNames)].sort();
      figma.ui.postMessage({ type: "load-fonts", fonts: uniqueFonts });
    } catch (e) {
      console.error("Error loading fonts", e);
    }
  }

  if (msg.type === "paste-to-figma") {
    const { code, language, font, tokens, showLineNumbers, themeBg, themeFg } =
      msg;

    // Helper function to try loading a font with fallback
    const loadFontWithFallback = async (family: string) => {
      // Common weights to try in order
      const weights = ["Regular", "Normal", "Book", "Medium", "400"];

      for (const weight of weights) {
        try {
          await figma.loadFontAsync({ family, style: weight });
          return { family, style: weight };
        } catch (e) {
          // Continue to next weight
        }
      }

      // If all fail, try to find ANY style for this family
      // (This is expensive as we have to list all fonts again, but it's a last resort)
      try {
        const allFonts = await figma.listAvailableFontsAsync();
        const fontStyles = allFonts.filter((f) => f.fontName.family === family);
        if (fontStyles.length > 0) {
          const firstStyle = fontStyles[0].fontName.style;
          await figma.loadFontAsync({ family, style: firstStyle });
          return { family, style: firstStyle };
        }
      } catch (e) {
        console.error("Failed to list fonts for fallback search", e);
      }

      // Final fallback to Inter
      console.warn(
        `Could not load any style for ${family}, falling back to Inter`
      );
      await figma.loadFontAsync({ family: "Inter", style: "Regular" });
      return { family: "Inter", style: "Regular" };
    };

    const loadedFont = await loadFontWithFallback(font);

    const nodes: SceneNode[] = [];

    const frame = figma.createFrame();
    frame.name = "Code Snippet";
    frame.layoutMode = "HORIZONTAL";
    frame.primaryAxisSizingMode = "AUTO";
    frame.counterAxisSizingMode = "AUTO";
    frame.paddingLeft = 16;
    frame.paddingRight = 16;
    frame.paddingTop = 16;
    frame.paddingBottom = 16;
    frame.itemSpacing = 16;

    if (themeBg) {
      frame.fills = [{ type: "SOLID", color: hexToRgb(themeBg) }];
    } else {
      frame.fills = [{ type: "SOLID", color: { r: 0.11, g: 0.11, b: 0.11 } }];
    }

    if (showLineNumbers) {
      const lines = code.split("\n").length;
      const lineNumbersText = Array.from(
        { length: lines },
        (_, i) => i + 1
      ).join("\n");

      const lineNumNode = figma.createText();
      lineNumNode.fontName = loadedFont;
      lineNumNode.fontSize = 12;
      lineNumNode.characters = lineNumbersText;
      lineNumNode.textAlignHorizontal = "RIGHT";
      lineNumNode.opacity = 0.5;

      if (themeFg) {
        lineNumNode.fills = [{ type: "SOLID", color: hexToRgb(themeFg) }];
      } else {
        lineNumNode.fills = [
          { type: "SOLID", color: { r: 0.8, g: 0.8, b: 0.8 } },
        ];
      }

      frame.appendChild(lineNumNode);
    }

    const textNode = figma.createText();
    textNode.fontName = loadedFont;
    textNode.characters = code;
    textNode.fontSize = 12;

    if (themeFg) {
      textNode.fills = [{ type: "SOLID", color: hexToRgb(themeFg) }];
    } else {
      textNode.fills = [{ type: "SOLID", color: { r: 0.8, g: 0.8, b: 0.8 } }];
    }

    if (tokens && Array.isArray(tokens)) {
      for (const token of tokens) {
        try {
          if (token.start >= 0 && token.end <= code.length) {
            if (token.color) {
              textNode.setRangeFills(token.start, token.end, [
                { type: "SOLID", color: hexToRgb(token.color) },
              ]);
            }
          }
        } catch (e) {
          console.error("Error setting range fill", e);
        }
      }
    }

    frame.appendChild(textNode);
    nodes.push(frame);

    figma.currentPage.selection = nodes;
    figma.viewport.scrollAndZoomIntoView(nodes);
  }
};

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  if (!hex) return { r: 0, g: 0, b: 0 };
  try {
    const color = Color(hex).rgb().object();
    return {
      r: color.r / 255,
      g: color.g / 255,
      b: color.b / 255,
    };
  } catch (e) {
    console.error("Invalid color format:", hex);
    return { r: 0, g: 0, b: 0 };
  }
}
