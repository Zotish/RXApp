/* Health documents: a list of what the person has on paper. Details only, no files. */
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import * as store from '../../care/careStore.js';
import { useLang } from '../../i18n/LanguageContext';
import Icon from '../../ui/Icon';
import {
  Button, Detail, Empty, Field, FormError, IconButton, PersonContext, RecordRow, Title,
} from '../../ui/kit';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';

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
  const [form, setForm] = useState({ name: '', kind: store.RECORD_KINDS[0], date: store.isoDay() });
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.date) { setError(t('Enter a document name and date.')); return; }
    const id = store.newId('record');
    change(store.addRecord, { ...form, id, name: form.name.trim() });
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
      <p className="mutedline">{t('Saves the details on this device. No file is uploaded.')}</p>
      <FormError>{error}</FormError>
      <Button type="submit">{t('Add document')}</Button>
    </form>
  );
}

export function DocumentDetail() {
  const { id } = useParams();
  const { t, day } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const goBack = useGoBack('/documents');
  const record = store.owned(care.records, care).find((r) => r.id === id);
  if (!record) return <Empty>{t('No record selected')}</Empty>;

  const remove = () => {
    change(store.removeRecord, record.id);
    goBack();
    showToast(t('Document removed'));
  };

  return (
    <>
      <PersonContext />
      <Title>{t('Document details')}</Title>
      <div className="doc-paper">
        <div className="record-icon"><Icon name="file" size={22} /></div>
        <h2>{t(record.name)}</h2>
        <p>{t('Details only · no file attached')}</p>
      </div>
      <Detail label={t('Type')}>{t(record.kind)}</Detail>
      <Detail label={t('Date')}>{day(record.date)}</Detail>
      <div className="sp18" />
      <Button variant="secondary" onClick={remove}>{t('Remove document')}</Button>
    </>
  );
}
