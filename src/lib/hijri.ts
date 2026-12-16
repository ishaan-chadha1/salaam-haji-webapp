/** Islamic date on the Umm al-Qura calendar (Saudi Arabia's official one), as in the phone app. */
export const HIJRI_MONTHS = ['Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah']

export function hijriDate(date: Date, timeZone?: string): { day: number; month: string; monthNumber: number; year: number } {
  const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone }).formatToParts(date)
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const monthNumber = get('month')
  return { day: get('day'), month: HIJRI_MONTHS[monthNumber - 1], monthNumber, year: get('year') }
}

export const formatHijri = (date: Date, timeZone?: string) => {
  const h = hijriDate(date, timeZone)
  return `${h.day} ${h.month} ${h.year} AH`
}
