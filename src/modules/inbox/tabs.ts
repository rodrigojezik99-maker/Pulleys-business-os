/** Pestañas del Inbox: las notas del equipo y los mensajes de Instagram. */
export const INBOX_TABS = (pendingChats: number) => [
  { href: "/inbox", label: "Por procesar" },
  { href: "/inbox?ver=convertida", label: "Convertidas" },
  { href: "/inbox?ver=archivada", label: "Archivadas" },
  { href: "/inbox/instagram", label: pendingChats ? `Instagram (${pendingChats})` : "Instagram" },
];
