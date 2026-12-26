/* =============================================
   VEDA - Check symptoms
   One path, three steps, all in the address so back, reload and links work:
   /symptom-checker?q=…&cat=…&area=…   the list
   /symptom-checker?id=fever           choose an age
   /symptom-checker?id=fever&age=…     the guidance
   A condition added by the clinic (id clinic-…) goes straight from the list to its guidance.
   ============================================= */
import { useNavigate, useSearchParams } from 'react-router-dom';
import { agesAvailableFor } from '../../data/medicalData';
import AgeStep from '../../features/conditions/AgeStep';
import ClinicGuidance from '../../features/conditions/ClinicGuidance';
import ConditionList from '../../features/conditions/ConditionList';
import { conditionById, conditionKey } from '../../features/conditions/conditionSearch.js';
import Guidance from '../../features/conditions/Guidance';
import { useClinicContent } from '../../features/content/useClinicContent.js';

export default function SymptomChecker() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { conditions: added } = useClinicContent();

  // A condition the clinic added has guidance only: no medicines, so no age to ask for.
  const fromClinic = added.find((c) => c.id === params.get('id'));
  const condition = conditionById(params.get('id'));
  const conditionId = conditionKey(condition);
  const age = condition && agesAvailableFor(condition).includes(params.get('age')) ? params.get('age') : '';

  if (fromClinic) return <ClinicGuidance key={fromClinic.id} condition={fromClinic} />;
  if (condition && age) return <Guidance key={`${conditionId}-${age}`} condition={condition} age={age} />;
  if (condition) {
    const openAge = (next) => navigate(`/symptom-checker?id=${encodeURIComponent(conditionId)}&age=${next}`);
    return <AgeStep key={conditionId} condition={condition} onContinue={openAge} />;
  }
  return (
    <ConditionList
      key={params.toString()}
      initialQuery={params.get('q') || ''} initialCategory={params.get('cat') || 'all'} initialArea={params.get('area') || ''}
    />
  );
}
