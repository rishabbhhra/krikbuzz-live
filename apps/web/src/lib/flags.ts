const TEAM_FLAGS: Record<string, string> = {
  india: '🇮🇳',
  ind: '🇮🇳',
  australia: '🇦🇺',
  aus: '🇦🇺',
  england: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  eng: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  'south africa': '🇿🇦',
  sa: '🇿🇦',
  rsa: '🇿🇦',
  'new zealand': '🇳🇿',
  nz: '🇳🇿',
  pakistan: '🇵🇰',
  pak: '🇵🇰',
  'sri lanka': '🇱🇰',
  sl: '🇱🇰',
  bangladesh: '🇧🇩',
  ban: '🇧🇩',
  afghanistan: '🇦🇫',
  afg: '🇦🇫',
  'west indies': '🌴',
  wi: '🌴',
  ireland: '🇮🇪',
  ire: '🇮🇪',
  zimbabwe: '🇿🇼',
  zim: '🇿🇼',
  netherlands: '🇳🇱',
  ned: '🇳🇱',
  scotland: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  sco: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  usa: '🇺🇸',
  nepal: '🇳🇵',
  nep: '🇳🇵',
};

export function getCountryFlag(teamNameOrCode?: string | null): string {
  if (!teamNameOrCode) return '🏏';
  const key = teamNameOrCode.trim().toLowerCase();
  return TEAM_FLAGS[key] ?? '🏏';
}
