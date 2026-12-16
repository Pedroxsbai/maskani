import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import ScreenScrollView from '../../../components/ScreenScrollView';
import AdminHeader from '../components/AdminHeader';
import ModerationTabs from '../components/ModerationTabs';
import ReportListItem from '../components/ReportListItem';
import ReportDetailPanel from '../components/ReportDetailPanel';
import ListingModerationRow from '../components/ListingModerationRow';
import { useAppData } from '../../../context/AppDataContext';
import colors from '../../../theme/colors';

export default function ModerationScreen({ onOpenUsers, onExitAdmin }) {
  const { reports, listings, decideReport, hideListing } = useAppData();
  const [activeTab, setActiveTab] = useState('Signalements');
  const [selectedReportId, setSelectedReportId] = useState(101);
  const selectedReport = reports.find((report) => report.id === selectedReportId);

  const confirmReportDecision = (decision) => {
    if (!selectedReport || selectedReport.status !== 'En attente') return;
    const isHide = decision === 'hide';
    Alert.alert(
      isHide ? 'Masquer l’annonce ?' : 'Rejeter le signalement ?',
      isHide ? 'Cette annonce ne sera plus visible dans les résultats.' : 'Le signalement sera clôturé sans masquer l’annonce.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Confirmer', style: isHide ? 'destructive' : 'default', onPress: () => decideReport(selectedReport.id, decision) },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <AdminHeader onToggleUsers={onOpenUsers} onExitAdmin={onExitAdmin} isUsers={false} />
      <ModerationTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        listingsCount={12}
        reportsCount={5}
      />
      <ScreenScrollView contentContainerStyle={styles.content}>
        {activeTab === 'Signalements' ? (
          <>
            <View style={styles.reportsList}>
              <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                {reports.map((report) => (
                  <ReportListItem
                    key={report.id}
                    report={report}
                    selected={selectedReportId === report.id}
                    onSelect={() => setSelectedReportId(report.id)}
                  />
                ))}
                {reports.length === 0 && <Text style={styles.empty}>Aucun signalement.</Text>}
              </ScrollView>
            </View>
            <ReportDetailPanel
              report={selectedReport}
              onReject={() => confirmReportDecision('reject')}
              onHide={() => confirmReportDecision('hide')}
            />
          </>
        ) : (
          <>
            <Text style={styles.listingHeading}>Annonces publiées</Text>
            <Text style={styles.listingSubtitle}>Consultez et gérez les annonces présentes sur MASKANI.</Text>
            {listings.map((listing) => (
              <ListingModerationRow
                key={listing.id}
                listing={listing}
                onToggleVisibility={() => hideListing(listing.id)}
              />
            ))}
            {listings.length === 0 && <Text style={styles.empty}>Aucune annonce disponible.</Text>}
          </>
        )}
      </ScreenScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  content: { paddingTop: 6, paddingHorizontal: 13, paddingBottom: 18 },
  empty: { padding: 20, color: colors.muted, textAlign: 'center', fontSize: 11 },
  reportsList: { maxHeight: 204, flexGrow: 0 },
  listingHeading: { color: colors.navy, fontSize: 16, fontWeight: '900', marginTop: 4 },
  listingSubtitle: { color: colors.muted, fontSize: 10, marginTop: 4, marginBottom: 9 },
});
