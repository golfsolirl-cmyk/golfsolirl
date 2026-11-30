/** Mirrors server print rules for portal document viewer toolbar. */
export const GSOL_PORTAL_DOCUMENT_PRINT_CSS = `
@media print {
  .gsol-portal-doc-toolbar,
  .gsol-portal-doc-toolbar * {
    display: none !important;
    visibility: hidden !important;
  }
  body {
    background: #ffffff !important;
  }
  .gsol-portal-doc-embed {
    border: none !important;
    box-shadow: none !important;
  }
}
`