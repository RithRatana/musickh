export function localizePublicHref(href, locale) {
  if (locale !== "km" || !href.startsWith("/")) return href;
  if (href === "/kh" || href.startsWith("/kh/")) return href;
  return href === "/" ? "/kh" : `/kh${href}`;
}
