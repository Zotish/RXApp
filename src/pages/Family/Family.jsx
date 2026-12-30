/* Family profiles: each keeps its own journal, documents and reminders on this device. */
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import * as store from '../../care/careStore.js';
import { useLang } from '../../i18n/LanguageContext';
import { Button, Detail, Field, FormError, IconButton, PersonRow, PersonTop, Title } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';
import useGoBack from '../../ui/useGoBack.js';

/** Puts another profile in use, and opens its health page. */
function useSwitch() {
  const { t } = useLang();
  const { change } = useCare();
  const navigate = useNavigate();
  const showToast = useToast();
  return (id) => { change(store.switchPerson, id); navigate('/my-health'); showToast(t('Profile switched')); };
}

export function Family() {
  const { t } = useLang();
  const { care } = useCare();
  const switchTo = useSwitch();
  const note = (p) => {
    if (p.id === care.activePerson) return t('Current profile');
    if (p.id === 'self') return t('Personal profile');
    return p.access ? t('Access enabled') : t('Access not enabled');
  };
  return (
    <>
      <div className="inlinebar">
        <Title>{t('Family')}</Title>
        <IconButton name="plus" className="green" label={t('Add family profile')} to="/family/new" />
      </div>
      <div className="list">
        {care.people.map((p) => (
          <PersonRow
            key={p.id} name={t(p.name)} sub={note(p)} tail={p.id === care.activePerson ? 'check' : 'chev'}
            // Back to oneself is one tap: there is nothing to look at or allow on one's own page.
            {...(p.id === 'self' && care.activePerson !== 'self' ? { onClick: () => switchTo('self') } : { to: `/family/${p.id}` })}
          />
        ))}
      </div>
      <Button to="/family/new">{t('Add family profile')}</Button>
      <p className="mutedline">{t('Only add someone who has agreed, or a person you care for.')}</p>
    </>
  );
}

export function FamilyAdd() {
  const { t } = useLang();
  const { change } = useCare();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [role, setRole] = useState(store.FAMILY_ROLES[0]);
  const [error, setError] = useState('');

  const save = (e) => {
    e.preventDefault();
    if (!name.trim()) { setError(t('Enter a name')); return; }
    const id = store.newId('person');
    change(store.addPerson, { id, name: name.trim(), role });
    navigate(`/family/${id}`, { replace: true });
  };

  return (
    <form onSubmit={save}>
      <Title>{t('Add family profile')}</Title>
      <Field label={t('Profile name')} value={name} maxLength={80} placeholder={t('e.g. Mother')} onChange={(e) => setName(e.target.value)} />
      <Field as="select" label={t('Relationship')} value={role} onChange={(e) => setRole(e.target.value)}>
        {store.FAMILY_ROLES.map((r) => <option key={r} value={r}>{t(r)}</option>)}
      </Field>
      <p className="mutedline">{t('Saved on this device. No invitation is sent.')}</p>
      <FormError>{error}</FormError>
      <Button type="submit">{t('Add profile')}</Button>
    </form>
  );
}

export function FamilyAccess() {
  const { id } = useParams();
  const { t } = useLang();
  const { care, change } = useCare();
  const switchTo = useSwitch();
  const showToast = useToast();
  const goBack = useGoBack('/family');
  const [asking, setAsking] = useState(false);
  const person = care.people.find((p) => p.id === id);
  if (!person) return <Navigate to="/family" replace />;

  const isSelf = person.id === 'self';
  const inUse = person.id === care.activePerson;
  const remove = () => {
    change(store.removePerson, person.id);
    goBack();
    showToast(t('Profile removed'));
  };

  return (
    <>
      <Title>{t('Family access')}</Title>
      <PersonTop large name={t(person.name)} sub={[t(person.role), inUse && t('Current profile')].filter(Boolean).join(' · ')} />
      <Detail label={t('Permission')}>{person.access ? t('Access enabled') : t('Not enabled')}</Detail>
      {!isSelf && (
        <>
          <p className="mutedline">{t('Turn this on only if the person, or their authorized caregiver, has agreed. Everything stays on this device.')}</p>
          <Button variant="secondary" onClick={() => change(store.setAccess, { id: person.id, access: !person.access })}>
            {person.access ? t('Remove access') : t('I have their permission')}
          </Button>
        </>
      )}
      <div className="sp12" />
      {!inUse && <Button disabled={!store.canUse(care, person.id)} onClick={() => switchTo(person.id)}>{t('Use this profile')}</Button>}
      {!isSelf && <Button variant="plainlink" aria-haspopup="dialog" onClick={() => setAsking(true)}>{t('Remove profile')}</Button>}

      {asking && (
        <Sheet title={t('Remove profile?')} onClose={() => setAsking(false)}>
          <p className="smallnote lead">{t('Their notes, documents and reminders on this device are deleted too.')}</p>
          <Button onClick={remove}>{t('Remove')}</Button>
        </Sheet>
      )}
    </>
  );
}
