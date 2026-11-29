/**
 * Málaga Aeropuerto climate normals (AEMET station 6155A, period 1981–2010).
 * Source: https://www.aemet.es/es/serviciosclimaticos/datosclimatologicos/valoresclimatologicos?l=6155A
 *
 * TM = average daily maximum (°C)
 * I  = average monthly sunshine hours
 * DR = average days with precipitation ≥ 1 mm
 */

export interface MalagaClimateMonth {
  readonly month: string
  readonly short: string
  /** Average daily high (°C) — AEMET TM */
  readonly avgHighC: number
  /** Average monthly sunshine hours — AEMET I */
  readonly sunshineHours: number
  /** Average rainy days (≥ 1 mm) — AEMET DR */
  readonly rainyDays: number
}

export const MALAGA_CLIMATE_SOURCE = {
  agency: 'AEMET (Agencia Estatal de Meteorología)',
  station: 'Málaga Aeropuerto — Ind. climatológico 6155A',
  period: '1981–2010',
  url: 'https://www.aemet.es/es/serviciosclimaticos/datosclimatologicos/valoresclimatologicos?l=6155A'
} as const

export const MALAGA_CLIMATE_MONTHS: readonly MalagaClimateMonth[] = [
  { month: 'January', short: 'Jan', avgHighC: 16.8, sunshineHours: 180, rainyDays: 5.8 },
  { month: 'February', short: 'Feb', avgHighC: 17.7, sunshineHours: 180, rainyDays: 4.8 },
  { month: 'March', short: 'Mar', avgHighC: 19.6, sunshineHours: 222, rainyDays: 4.0 },
  { month: 'April', short: 'Apr', avgHighC: 21.4, sunshineHours: 244, rainyDays: 4.5 },
  { month: 'May', short: 'May', avgHighC: 24.3, sunshineHours: 292, rainyDays: 3.1 },
  { month: 'June', short: 'Jun', avgHighC: 28.1, sunshineHours: 329, rainyDays: 0.8 },
  { month: 'July', short: 'Jul', avgHighC: 30.5, sunshineHours: 347, rainyDays: 0.1 },
  { month: 'August', short: 'Aug', avgHighC: 30.8, sunshineHours: 316, rainyDays: 0.5 },
  { month: 'September', short: 'Sep', avgHighC: 28.2, sunshineHours: 255, rainyDays: 2.1 },
  { month: 'October', short: 'Oct', avgHighC: 24.1, sunshineHours: 215, rainyDays: 4.4 },
  { month: 'November', short: 'Nov', avgHighC: 20.1, sunshineHours: 172, rainyDays: 5.6 },
  { month: 'December', short: 'Dec', avgHighC: 17.5, sunshineHours: 160, rainyDays: 6.6 }
] as const
