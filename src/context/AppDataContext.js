import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { initialState, favoriteProperties } from '../data/mockData';

const AppDataContext = createContext(null);

export function AppDataProvider({ repository, children }) {
  const [state, setState] = useState(initialState);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let isMounted = true;
    repository.load().then((savedState) => {
      if (isMounted) {
        setState(savedState || initialState);
        setIsHydrated(true);
      }
    });
    return () => { isMounted = false; };
  }, [repository]);

  useEffect(() => {
    if (isHydrated) repository.save(state);
  }, [repository, state, isHydrated]);

  const toggleFavorite = useCallback((propertyId) => {
    setState((current) => ({
      ...current,
      favoriteIds: current.favoriteIds.includes(propertyId)
        ? current.favoriteIds.filter((id) => id !== propertyId)
        : [...current.favoriteIds, propertyId],
    }));
  }, []);

  const updateProfile = useCallback((updatedProfile) => {
    setState((current) => ({ ...current, profile: { ...current.profile, ...updatedProfile } }));
  }, []);

  const setOwnerMode = useCallback((enabled) => {
    setState((current) => ({ ...current, ownerMode: enabled }));
  }, []);

  const setNotificationsEnabled = useCallback((enabled) => {
    setState((current) => ({ ...current, notificationsEnabled: enabled }));
  }, []);

  const decideReport = useCallback((reportId, decision) => {
    setState((current) => ({
      ...current,
      reports: current.reports.map((report) => report.id === reportId
        ? { ...report, status: decision === 'hide' ? 'Masquée' : 'Rejeté' }
        : report),
      listings: decision === 'hide'
        ? current.listings.map((listing) => {
          const matchingReport = current.reports.find((report) => report.id === reportId);
          return matchingReport && listing.id === matchingReport.propertyId
            ? { ...listing, status: 'Masquée' }
            : listing;
        })
        : current.listings,
    }));
  }, []);

  const hideListing = useCallback((listingId) => {
    setState((current) => ({
      ...current,
      listings: current.listings.map((listing) => listing.id === listingId
        ? { ...listing, status: listing.status === 'Masquée' ? 'Publiée' : 'Masquée' }
        : listing),
    }));
  }, []);

  const updateUserStatus = useCallback((userId, status, reason) => {
    setState((current) => ({
      ...current,
      users: current.users.map((user) => user.id === userId
        ? { ...user, status, suspensionReason: reason === undefined ? user.suspensionReason : reason }
        : user),
    }));
  }, []);

  const value = useMemo(() => {
    const properties = favoriteProperties.filter((property) => state.favoriteIds.includes(property.id));
    return {
      ...state,
      isHydrated,
      favoriteProperties: properties,
      favoriteCount: properties.length,
      toggleFavorite,
      updateProfile,
      setOwnerMode,
      setNotificationsEnabled,
      decideReport,
      hideListing,
      updateUserStatus,
    };
  }, [state, isHydrated, toggleFavorite, updateProfile, setOwnerMode, setNotificationsEnabled, decideReport, hideListing, updateUserStatus]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const context = useContext(AppDataContext);
  if (!context) throw new Error('useAppData must be used inside AppDataProvider');
  return context;
}
