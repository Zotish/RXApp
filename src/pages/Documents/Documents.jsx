/* Health documents: what the person has on paper, each with an optional photo or file.
   Everything stays on this device; nothing is uploaded. */
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import * as store from '../../care/careStore.js';
import { MAX_FILE_BYTES, filesSupported, readFile, saveFile } from '../../care/documentFiles.js';
import { useLang } from '../../i18n/LanguageContext';
import Icon from '../../ui/Icon';
import {
  Button, Detail, Empty, Field, FormError, IconButton, PersonContext, RecordRow, Title,
} from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';
import { shrinkPhoto } from '../../utils/photo.js';

const ACCEPT = 'image/*,application/pdf';
const TOO_BIG = 'The file must be under 10 MB.';
const NOT_SAVED = 'The file could not be saved on this device.';
const isPhoto = (file) => Boolean(file?.type?.startsWith('image/'));
/** Why a chosen file cannot be kept, as text for t(…); '' when it can. A photo is judged after it has been made smaller. */
const problemWith = (file) => (!isPhoto(file) && file.type !== 'application/pdf' ? 'Choose a photo or a PDF.'
  : !isPhoto(file) && file.size > MAX_FILE_BYTES ? TOO_BIG : '');

/** Keeps the photo or file under the document's id, and returns what to remember about it. Throws TOO_BIG or NOT_SAVED. */
async function keepFile(id, file) {
  const blob = await shrinkPhoto(file);
  if (blob.size > MAX_FILE_BYTES) throw new Error(TOO_BIG);
  try { await saveFile(id, blob); } catch { throw new Error(NOT_SAVED); }
  return { name: file.name, type: blob.type || file.type, size: blob.size };
}

export function Documents() {
  const { t, day } = useLang();
  const { care } = useCare();
  const records = store.owned(care.records, care);
  return (
    <>
      <PersonContext />
      <div className="inlinebar">
        <Title>{t('Health documents')}</Title>
        <IconButton name="plus" className="green" label={t('Add document')} to="/documents/new" />
      </div>
      <div className="list">
        {records.map((r) => <RecordRow key={r.id} title={t(r.name)} sub={`${t(r.kind)} · ${day(r.date)}`} to={`/documents/${r.id}`} />)}
        {!records.length && <Empty>{t('No records yet')}</Empty>}
      </div>
      <Button to="/documents/new">{t('Add document')}</Button>
    </>
  );
}

export function DocumentAdd() {
  const { t } = useLang();
  const { change } = useCare();
  const navigate = useNavigate();
  const showToast = useToast();
  const fileRef = useRef(null);
  const [form, setForm] = useState({ name: '', kind: store.RECORD_KINDS[0], date: store.isoDay() });
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const onFile = (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = ''; // so the same file can be chosen again after removing it
    if (!chosen) return;
    const problem = problemWith(chosen);
    setError(t(problem));
    if (!problem) setFile(chosen);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.date) { setError(t('Enter a document name and date.')); return; }
    const id = store.newId('record');
    let kept = null;
    if (file) {
      setBusy(true);
      try { kept = await keepFile(id, file); } catch (err) { setError(t(err.message)); setBusy(false); return; }
    }
    change(store.addRecord, { ...form, id, name: form.name.trim(), file: kept });
    navigate(`/documents/${id}`, { replace: true });
    showToast(t('Document added'));
  };

  return (
    <form onSubmit={save}>
      <PersonContext />
      <Title>{t('Add document')}</Title>
      <Field label={t('Document name')} value={form.name} maxLength={120} placeholder={t('e.g. Blood test report')} onChange={set('name')} />
      <Field as="select" label={t('Type')} value={form.kind} onChange={set('kind')}>
        {store.RECORD_KINDS.map((k) => <option key={k} value={k}>{t(k)}</option>)}
      </Field>
      <Field label={t('Date')} type="date" value={form.date} onChange={set('date')} />
      {filesSupported() && (
        <div className="fileline">
          <input ref={fileRef} type="file" accept={ACCEPT} onChange={onFile} hidden />
          <Button variant="text-button" icon="plus" onClick={() => fileRef.current?.click()}>{file ? t('Change photo or file') : t('Add photo or file')}</Button>
          {file && <span className="mini">{file.name}</span>}
          {file && <Button variant="text-button" onClick={() => setFile(null)}>{t('Remove')}</Button>}
        </div>
      )}
      <p className="mutedline">{t('Saves the details on this device. No file is uploaded.')}</p>
      <FormError>{error}</FormError>
      <Button type="submit" disabled={busy}>{busy ? t('Saving…') : t('Add document')}</Button>
    </form>
  );
}

/** The document's photo or file as an address the page can show. `missing`: it was attached, but this device no longer has it. */
function useKeptFile(record) {
  const [kept, setKept] = useState({ of: '', url: '', missing: false });
  const id = record?.id;
  const stamp = record?.file ? `${id}:${record.file.name}:${record.file.size}` : '';
  useEffect(() => {
    if (!stamp) return undefined;
    let url = '';
    let current = true;
    const show = (blob) => {
      if (!current) return;
      url = blob ? URL.createObjectURL(blob) : '';
      setKept({ of: stamp, url, missing: !blob });
    };
    readFile(id).then(show).catch(() => show(null));
    return () => { current = false; if (url) URL.revokeObjectURL(url); };
  }, [id, stamp]);
  return stamp && kept.of === stamp ? kept : { url: '', missing: false };
}

export function DocumentDetail() {
  const { id } = useParams();
  const { t, day } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const goBack = useGoBack('/documents');
  const fileRef = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(''); // '', 'document' or 'file': what is about to be removed
  const record = store.owned(care.records, care).find((r) => r.id === id);
  const kept = useKeptFile(record);
  if (!record) return <Empty>{t('No record selected')}</Empty>;

  const remove = () => {
    change(store.removeRecord, record.id);
    goBack();
    showToast(t('Document removed'));
  };
  const onFile = async (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) return;
    const problem = problemWith(chosen);
    setError(t(problem));
    if (problem) return;
    setBusy(true);
    try {
      change(store.setRecordFile, record.id, await keepFile(record.id, chosen));
      showToast(t('File added'));
    } catch (err) { setError(t(err.message)); }
    setBusy(false);
  };
  const removeFile = () => {
    change(store.setRecordFile, record.id, null); // the photo or file itself goes with it, see CareContext
    setAsking('');
    showToast(t('File removed'));
  };
  const photo = kept.url && isPhoto(record.file);

  return (
    <>
      <PersonContext />
      <Title>{t('Document details')}</Title>
      <div className="doc-paper">
        {photo
          ? <a href={kept.url} target="_blank" rel="noopener noreferrer"><img className="doc-photo" src={kept.url} alt={t(record.name)} /></a>
          : <div className="record-icon"><Icon name="file" size={22} /></div>}
        <h2>{t(record.name)}</h2>
        <p>{!record.file ? t('Details only · no file attached') : kept.missing ? t('The file is no longer on this device.') : t('Kept on this device only')}</p>
        {kept.url && !photo && <Button variant="secondary" icon="file" href={kept.url} target="_blank" rel="noopener noreferrer">{t('Open file')}</Button>}
      </div>
      <Detail label={t('Type')}>{t(record.kind)}</Detail>
      <Detail label={t('Date')}>{day(record.date)}</Detail>
      <div className="sp18" />
      {filesSupported() && (
        <>
          <input ref={fileRef} type="file" accept={ACCEPT} onChange={onFile} hidden />
          {record.file
            ? <Button variant="secondary" aria-haspopup="dialog" onClick={() => setAsking('file')}>{t('Remove file')}</Button>
            : <Button variant="secondary" icon="plus" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? t('Saving…') : t('Add photo or file')}</Button>}
          <FormError>{error}</FormError>
          <div className="sp12" />
        </>
      )}
      <Button variant="secondary" aria-haspopup="dialog" onClick={() => setAsking('document')}>{t('Remove document')}</Button>
      {asking && (
        <Sheet title={asking === 'file' ? t('Remove file?') : t('Remove document?')} onClose={() => setAsking('')}>
          <p className="smallnote lead">{t('It cannot be undone.')}</p>
          <Button onClick={asking === 'file' ? removeFile : remove}>{t('Remove')}</Button>
        </Sheet>
      )}
    </>
  );
}
