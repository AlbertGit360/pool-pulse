import { NotesList } from "./NotesList";

export default function NotesPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold">My notes</h1>
        <p className="opacity-70">Each note keeps the pool&apos;s numbers from the moment you wrote it, next to today&apos;s.</p>
      </div>
      <NotesList />
    </div>
  );
}
