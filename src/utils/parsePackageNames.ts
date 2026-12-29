const PACKAGE_NAME = /^[A-Za-z]\w*(\.[A-Za-z0-9_]+)+$/;

/** Accepts one name per line, a comma separated list or a pasted JSON request body. */
export function parsePackageNames(text: string) {
  const tokens = text.split(/[\s,;:"'[\]{}]+/).filter((t) => t && t !== "packageNames");
  const valid = [...new Set(tokens.filter((t) => t.length <= 255 && PACKAGE_NAME.test(t)))];
  const invalid = [...new Set(tokens.filter((t) => !valid.includes(t)))];
  return { valid, invalid };
}
