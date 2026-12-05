type Category = 'length' | 'mass' | 'volume' | 'time' | 'data' | 'speed' | 'temperature';

type Unit = {
  id: string;
  category: Category;
  toBase: number;
  display: string;
  aliases: readonly string[];
};

const UNITS: readonly Unit[] = [
  { id: 'mm', category: 'length', toBase: 0.001, display: 'mm', aliases: ['mm', 'millimeter', 'millimeters'] },
  { id: 'cm', category: 'length', toBase: 0.01, display: 'cm', aliases: ['cm', 'centimeter', 'centimeters'] },
  { id: 'm', category: 'length', toBase: 1, display: 'm', aliases: ['m', 'meter', 'meters', 'metre', 'metres'] },
  { id: 'km', category: 'length', toBase: 1000, display: 'km', aliases: ['km', 'kilometer', 'kilometers', 'kilometre', 'kilometres'] },
  { id: 'in', category: 'length', toBase: 0.0254, display: 'in', aliases: ['in', 'inch', 'inches'] },
  { id: 'ft', category: 'length', toBase: 0.3048, display: 'ft', aliases: ['ft', 'foot', 'feet'] },
  { id: 'mi', category: 'length', toBase: 1609.344, display: 'mi', aliases: ['mi', 'mile', 'miles'] },
  { id: 'g', category: 'mass', toBase: 0.001, display: 'g', aliases: ['g', 'gram', 'grams'] },
  { id: 'kg', category: 'mass', toBase: 1, display: 'kg', aliases: ['kg', 'kilogram', 'kilograms'] },
  { id: 'oz', category: 'mass', toBase: 0.028349523125, display: 'oz', aliases: ['oz', 'ounce', 'ounces'] },
  { id: 'lb', category: 'mass', toBase: 0.45359237, display: 'lb', aliases: ['lb', 'lbs', 'pound', 'pounds'] },
  { id: 'ml', category: 'volume', toBase: 0.001, display: 'ml', aliases: ['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'] },
  { id: 'l', category: 'volume', toBase: 1, display: 'l', aliases: ['l', 'liter', 'liters', 'litre', 'litres'] },
  { id: 'cup', category: 'volume', toBase: 0.2365882365, display: 'cup', aliases: ['cup', 'cups'] },
  { id: 'gal', category: 'volume', toBase: 3.785411784, display: 'gal', aliases: ['gal', 'gallon', 'gallons'] },
  { id: 's', category: 'time', toBase: 1, display: 's', aliases: ['s', 'sec', 'second', 'seconds'] },
  { id: 'min', category: 'time', toBase: 60, display: 'min', aliases: ['min', 'mins', 'minute', 'minutes'] },
  { id: 'h', category: 'time', toBase: 3600, display: 'h', aliases: ['h', 'hr', 'hour', 'hours'] },
  { id: 'b', category: 'data', toBase: 1, display: 'B', aliases: ['b', 'byte', 'bytes'] },
  { id: 'kb', category: 'data', toBase: 1000, display: 'KB', aliases: ['kb', 'kilobyte', 'kilobytes'] },
  { id: 'mb', category: 'data', toBase: 1e6, display: 'MB', aliases: ['mb', 'megabyte', 'megabytes'] },
  { id: 'gb', category: 'data', toBase: 1e9, display: 'GB', aliases: ['gb', 'gigabyte', 'gigabytes'] },
  { id: 'kib', category: 'data', toBase: 1024, display: 'KiB', aliases: ['kib', 'kibibyte', 'kibibytes'] },
  { id: 'mib', category: 'data', toBase: 1024 ** 2, display: 'MiB', aliases: ['mib', 'mebibyte', 'mebibytes'] },
  { id: 'gib', category: 'data', toBase: 1024 ** 3, display: 'GiB', aliases: ['gib', 'gibibyte', 'gibibytes'] },
  { id: 'tib', category: 'data', toBase: 1024 ** 4, display: 'TiB', aliases: ['tib', 'tebibyte', 'tebibytes'] },
  { id: 'kmh', category: 'speed', toBase: 1 / 3.6, display: 'km/h', aliases: ['km/h', 'kmh', 'kph'] },
  { id: 'mph', category: 'speed', toBase: 0.44704, display: 'mph', aliases: ['mph'] },
  { id: 'c', category: 'temperature', toBase: 0, display: '°C', aliases: ['c', 'celsius'] },
  { id: 'f', category: 'temperature', toBase: 0, display: '°F', aliases: ['f', 'fahrenheit'] },
  { id: 'k', category: 'temperature', toBase: 0, display: 'K', aliases: ['k', 'kelvin'] },
];

const ALIAS = new Map<string, Unit>();
for (const unit of UNITS) {
  for (const alias of unit.aliases) ALIAS.set(alias, unit);
}

export function normalizeUnitName(raw: string): string {
  return raw.trim().toLowerCase().replace(/°/g, '').replace(/\s+/g, '');
}

function lookup(raw: string): Unit | undefined {
  return ALIAS.get(normalizeUnitName(raw));
}

export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return 'not a number';
  const rounded = Math.round(value * 1e6) / 1e6;
  return String(rounded);
}

export function convertPhrase(input: string): string | null {
  let text = input.trim().replace(/[?？]\s*$/u, '').trim();
  text = text.replace(/^convert\s+/i, '');
  const match = text.match(/^(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*(.+?)\s+(?:to|into|in)\s+(.+)$/i);
  if (!match) return null;
  const value = Number(match[1]);
  const from = lookup(match[2]);
  const to = lookup(match[3]);
  if (!from || !to || !Number.isFinite(value)) return null;
  if (from.category !== to.category) {
    return `I can’t convert ${from.display} to ${to.display}. They’re different kinds of units.`;
  }
  try {
    const result = from.category === 'temperature' ? convertTemperature(value, from.id, to.id) : (value * from.toBase) / to.toBase;
    return `${formatQuantity(value)} ${from.display} = ${formatQuantity(result)} ${to.display}`;
  } catch (error) {
    return error instanceof Error ? error.message : 'That conversion didn’t work.';
  }
}

function convertTemperature(value: number, from: string, to: string): number {
  const kelvin = toKelvin(value, from);
  if (kelvin < -1e-9) throw new Error('That temperature is below absolute zero.');
  return fromKelvin(kelvin, to);
}

function toKelvin(value: number, unit: string): number {
  if (unit === 'c') return value + 273.15;
  if (unit === 'f') return ((value - 32) * 5) / 9 + 273.15;
  return value;
}

function fromKelvin(kelvin: number, unit: string): number {
  if (unit === 'c') return kelvin - 273.15;
  if (unit === 'f') return ((kelvin - 273.15) * 9) / 5 + 32;
  return kelvin;
}
