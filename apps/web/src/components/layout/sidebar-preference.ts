export const sidebarCookie = 'teamflow-sidebar';

export function saveSidebarPreference(collapsed: boolean) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${sidebarCookie}=${collapsed ? 'compact' : 'expanded'}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}
