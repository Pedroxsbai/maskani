import { supabase } from '@/lib/supabase';
import { fetchVisitLocation, type VisitSummary } from '@/lib/visits';
import { router } from 'expo-router';
import * as React from 'react';
import { Alert, Linking, Platform } from 'react-native';

/** Opens the conversation of a visit (the one about its listing), or starts it for a tenant. */
async function openVisitConversation(visit: VisitSummary) {
  if (visit.listingId) {
    const { data } = await supabase
      .from('conversations')
      .select('id')
      .eq('listing_id', visit.listingId)
      .eq('tenant_id', visit.tenantId)
      .maybeSingle();
    if (data?.id) {
      router.push({ pathname: '/conversation/[id]', params: { id: data.id as string } });
      return;
    }
    if (!visit.iAmOwner) {
      router.push({ pathname: '/conversation/[id]', params: { id: 'new', listingId: visit.listingId } });
      return;
    }
  }
  Alert.alert('Messages', 'Aucune conversation n’est liée à cette visite.');
}

/**
 * Directions to a booked visit. The exact place is given by the database only to the two people
 * of a confirmed visit; otherwise nothing is opened.
 */
async function openVisitDirections(visit: VisitSummary) {
  const location = await fetchVisitLocation(visit.id);
  if (!location || (location.latitude == null && !location.address)) {
    Alert.alert('Itinéraire', 'L’adresse sera disponible une fois la visite confirmée et l’emplacement renseigné par le propriétaire.');
    return;
  }
  const destination =
    location.latitude != null && location.longitude != null
      ? `${location.latitude},${location.longitude}`
      : encodeURIComponent(location.address ?? '');
  const google = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
  const apple = `http://maps.apple.com/?daddr=${destination}`;
  const open = (url: string) => Linking.openURL(url).catch(() => Alert.alert('Itinéraire', 'Impossible d’ouvrir une application de navigation.'));

  if (Platform.OS === 'ios') {
    Alert.alert('Itinéraire', location.address ?? undefined, [
      { text: 'Plans', onPress: () => open(apple) },
      { text: 'Google Maps', onPress: () => open(google) },
      { text: 'Annuler', style: 'cancel' },
    ]);
  } else {
    // Android opens Google Maps or the navigation app chosen by the user.
    open(google);
  }
}

function useVisitNavigation() {
  const openVisit = React.useCallback((visit: VisitSummary, action?: 'propose' | 'reject') => {
    router.push({ pathname: '/visit/[id]', params: action ? { id: visit.id, action } : { id: visit.id } });
  }, []);
  return { openVisit, openVisitConversation, openVisitDirections };
}

export { openVisitConversation, openVisitDirections, useVisitNavigation };
