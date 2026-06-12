import { describe, expect, test } from "vitest";
import { isIgnoredPath, posixDirname, posixJoin } from "../lib/files";

describe("files", () => {
  test("ignores dependency and VCS directories", () => {
    expect(isIgnoredPath("C:\\proj\\node_modules\\x\\index.js")).toBe(true);
    expect(isIgnoredPath("/proj/.git/HEAD")).toBe(true);
    expect(isIgnoredPath("/proj/.env.local")).toBe(true);
    expect(isIgnoredPath("/proj/src/app.ts")).toBe(false);
    expect(isIgnoredPath("C:\\proj\\public\\index.html")).toBe(false);
  });

  test("posix helpers normalize paths", () => {
    expect(posixJoin("/var/www", "app", "css/site.css")).toBe("/var/www/app/css/site.css");
    expect(posixJoin("public_html", "index.html")).toBe("public_html/index.html");
    expect(posixDirname("/a/b/c.txt")).toBe("/a/b");
    expect(posixDirname("file.txt")).toBe("/");
  });
});
