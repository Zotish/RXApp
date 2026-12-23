import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/** Goes back one step, or to the screen's parent when it was opened directly. */
export default function useGoBack(parent = '/') {
  const navigate = useNavigate();
  return useCallback(() => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(parent, { replace: true });
  }, [navigate, parent]);
}
