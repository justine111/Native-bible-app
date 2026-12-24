import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  BText,
  Field,
  Sheet,
  space,
} from '../beui';
import { Button } from './vui';
import { formatRef } from '../data/books';
import { deleteNote, saveNote } from '../db/queries';

// note: { id?, title?, body?, book?, chapter?, verse? }. A note without book/chapter is a freeform journal entry.
export default function NoteEditorSheet({ visible, note, onClose, onSaved }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTitle(note?.title || '');
    setBody(note?.body || '');
  }, [note, visible]);

  if (!note) return null;
  const linked = note.book && note.chapter;
  const canSave = title.trim().length > 0 || body.trim().length > 0;

  const save = async () => {
    setBusy(true);
    try {
      await saveNote({ ...note, title: title.trim(), body: body.trim() });
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteNote(note.id);
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={note.id ? 'Edit note' : 'New note'}>
      {linked ? (
        <BText variant="caption" soft style={{ marginBottom: space.sm }}>
          {formatRef(note.book, note.chapter, note.verse)}
        </BText>
      ) : null}
      <Field placeholder="Title" value={title} onChangeText={setTitle} style={{ marginBottom: space.md }} />
      <Field placeholder="What stood out to you?" value={body} onChangeText={setBody} multiline />
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg }}>
        <Button label="Save note" onPress={save} disabled={!canSave} loading={busy} style={{ flex: 1 }} />
        {note.id ? <Button variant="soft" label="Delete" onPress={remove} disabled={busy} /> : null}
      </View>
    </Sheet>
  );
}
