import { useState, useEffect } from 'react';
import { leaguesApi } from '../api/leagues';
import type { LeaguePublic } from '../types';

export const useLeague = (leagueId: string | undefined) => {
  const [league, setLeague] = useState<LeaguePublic | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!leagueId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    leaguesApi
      .get(leagueId)
      .then(setLeague)
      .catch((e) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, [leagueId]);

  return { league, isLoading, error };
};
