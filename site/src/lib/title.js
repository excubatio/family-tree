const SITE_NAME = 'Buff & Patten Family Archive';

export function siteName() {
  return SITE_NAME;
}

/** Sets the document title: "Person · Buff & Patten Family Archive". */
export function setPageTitle(text) {
  document.title = text ? `${text} · ${SITE_NAME}` : SITE_NAME;
}
