// cn(...): joins class names and drops the ones a later class overrides
// ("p-2 p-4" -> "p-4"). It has to know our own font sizes (index.css:
// --text-tiny ... --text-display); otherwise it takes "text-label" for a
// colour, and "text-label text-muted-foreground" would lose the size.
import { createCn } from "cn/config";

const SIZES = ["tiny", "label", "small", "body", "title", "section", "page", "display"];

export const cn = createCn({
  extend: { classGroups: { "font-size": [{ text: SIZES }] } },
});
