import { expect, it } from "vitest";
import { explainWpAuthError, normalizeWpBase } from "./wordpress";

it.each([
  ["example.com", "https://example.com"],
  ["https://example.com/", "https://example.com"],
  ["https://example.com/wp-admin/edit.php", "https://example.com"],
  ["https://example.com/blog/wp-json/", "https://example.com/blog"],
  ["https://example.com/?x=1#y", "https://example.com"],
])("normalizes %s", (input, out) => expect(normalizeWpBase(input)).toBe(out));

it.each([
  [401, "incorrect_password", /application password is wrong/],
  [401, "invalid_username", /doesn't recognize that username/],
  [401, "rest_not_logged_in", /didn't receive the login details/],
  [401, "application_passwords_disabled", /turned off/],
  [403, "rest_forbidden", /Editor or Administrator/],
  [403, undefined, /firewall/],
  [401, undefined, /rejected the username or application password/],
])("explains WordPress %i %s", (status, code, msg) => expect(explainWpAuthError(status, code)).toMatch(msg));
