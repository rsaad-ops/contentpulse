import { expect, it } from "vitest";
import { normalizeWpBase } from "./wordpress";

it.each([
  ["example.com", "https://example.com"],
  ["https://example.com/", "https://example.com"],
  ["https://example.com/wp-admin/edit.php", "https://example.com"],
  ["https://example.com/blog/wp-json/", "https://example.com/blog"],
  ["https://example.com/?x=1#y", "https://example.com"],
])("normalizes %s", (input, out) => expect(normalizeWpBase(input)).toBe(out));
