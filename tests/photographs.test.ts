import {existsSync} from "node:fs";
import {describe,expect,it} from "vitest";
import manifest from "../src/content/photographs.json";
import {photographs,safeImage} from "../src/lib/photographs";

describe("public property photographs",()=>{
  it("preserves original dimensions and house provenance and excludes unpublished photographs",()=>{
    expect(manifest).toHaveLength(31);
    expect(photographs).toHaveLength(28);
    expect(new Set(photographs.map(photo=>photo.path)).size).toBe(28);
    for(const photo of photographs) {
      expect(photo.width).toBeGreaterThan(0);
      expect(photo.height).toBeGreaterThan(0);
      expect(existsSync("public"+photo.path)).toBe(true);
      if(photo.house) expect(photo.path).toContain("/houses/"+photo.house+"/");
      else expect(photo.path).toContain("/exterior/");
    }
  });
  it("accepts known public assets and credential-free HTTPS URLs",()=>{
    expect(safeImage(photographs[0].path)).toBe(photographs[0].path);
    expect(safeImage("https://example.com/image.webp")).toBe("https://example.com/image.webp");
    for(const value of ["//example.com/image.webp","https://name:password@example.com/image.webp","data:image/png,abc","/images/aho/exterior/../private.webp"]) {
      expect(safeImage(value)).toBeNull();
    }
  });
});
