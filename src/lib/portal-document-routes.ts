export const portalDocumentPath = (
  docType: string,
  id: string,
  audience: 'dashboard' | 'admin' = 'dashboard'
) => {
  const type = encodeURIComponent(docType.trim())
  const docId = encodeURIComponent(id.trim())
  return audience === 'admin' ? `/admin/documents/${type}/${docId}` : `/dashboard/documents/${type}/${docId}`
}