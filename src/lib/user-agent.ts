/** „Chrome na Windowsie", „Safari na iPhonie" — czytelna nazwa urządzenia z User-Agenta. */
export function describeDevice(ua: string): string {
  if (!ua) return 'Nieznane urządzenie';

  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua) || /CriOS\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : /curl|node|undici|vitest/i.test(ua)
              ? 'Program'
              : 'Przeglądarka';

  const os = /iPhone/.test(ua)
    ? 'iPhonie'
    : /iPad/.test(ua)
      ? 'iPadzie'
      : /Android/.test(ua)
        ? 'Androidzie'
        : /Windows/.test(ua)
          ? 'Windowsie'
          : /Mac OS X|Macintosh/.test(ua)
            ? 'Macu'
            : /Linux/.test(ua)
              ? 'Linuksie'
              : '';

  return os ? `${browser} na ${os}` : browser;
}
