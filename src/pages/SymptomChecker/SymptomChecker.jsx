/* =============================================
   VEDA - Check symptoms
   One path, three steps, all in the address so back, reload and links work:
   /symptom-checker?q=…&cat=…&area=…   the list
   /symptom-checker?id=…               choose an age
   /symptom-checker?id=…&age=…         the guidance
   ============================================= */
import { useNavigate, useSearchParams } from 'react-router-dom';
import { agesAvailableFor } from '../../data/medicalData';
import AgeStep from '../../features/conditions/AgeStep';
import ConditionList from '../../features/conditions/ConditionList';
import { conditionById } from '../../features/conditions/conditionSearch.js';
import Guidance from '../../features/conditions/Guidance';

export default function SymptomChecker() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const condition = conditionById(params.get('id'));
  const conditionId = condition?.id || '';
  const age = condition && agesAvailableFor(condition).includes(params.get('age')) ? params.get('age') : '';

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
