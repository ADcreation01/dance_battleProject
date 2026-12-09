/** A tab is current on its own page and, unless exact, on pages below it. */
export function isCurrent(pathname: string, href: string, exact = false) {
  return pathname === href || (!exact && pathname.startsWith(`${href}/`));
}
