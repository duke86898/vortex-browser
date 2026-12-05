import { createShortId } from '../ids';

export type Note = { id: string; text: string; createdAt: number };

export type NoteCommand =
  | { kind: 'add'; text: string }
  | { kind: 'list' }
  | { kind: 'search'; query: string }
  | { kind: 'delete'; id: string };

export function parseNoteCommand(input: string): NoteCommand | null {
  const text = input.trim().replace(/\s+/g, ' ');
  if (/^notes?$/i.test(text) || /^list notes$/i.test(text)) return { kind: 'list' };
  const search = text.match(/^(?:search|find) notes?\s+(.+)$/i);
  if (search) return { kind: 'search', query: search[1].trim() };
  const remove = text.match(/^delete note\s+#?([a-z0-9]{3,12})\s*$/i);
  if (remove) return { kind: 'delete', id: remove[1].toLowerCase() };
  const add = text.match(/^(?:note|save note|quick note)\s+(.+)$/i);
  if (add) return { kind: 'add', text: add[1].trim() };
  return null;
}

export function applyNoteCommand(notes: readonly Note[], command: NoteCommand, now: number, id = createShortId()): { notes: Note[]; text: string } {
  if (command.kind === 'add') {
    const note: Note = { id, text: command.text, createdAt: now };
    return { notes: [note, ...notes].slice(0, 200), text: `Saved note ${note.id}: ${note.text}` };
  }
  if (command.kind === 'list') {
    if (!notes.length) return { notes: [...notes], text: 'No notes yet. Try `note Buy milk`.' };
    return { notes: [...notes], text: notes.map((note) => `${note.id} · ${note.text}`).join('\n') };
  }
  if (command.kind === 'search') {
    const q = command.query.toLowerCase();
    const found = notes.filter((note) => note.text.toLowerCase().includes(q));
    if (!found.length) return { notes: [...notes], text: `No notes mention “${command.query}”.` };
    return { notes: [...notes], text: found.map((note) => `${note.id} · ${note.text}`).join('\n') };
  }
  const match = notes.filter((note) => note.id.toLowerCase().startsWith(command.id));
  if (match.length !== 1) {
    return {
      notes: [...notes],
      text: match.length === 0 ? `I don’t have a note with id ${command.id}.` : 'That matches more than one note. Use the full id.',
    };
  }
  return { notes: notes.filter((note) => note.id !== match[0].id), text: `Deleted note ${match[0].id}.` };
}
