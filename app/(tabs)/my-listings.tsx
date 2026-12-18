import { useCallback, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import {
  Home,
  Plus,
  MapPin,
  BedDouble,
  Bath,
  Maximize,
  Pencil,
  Eye,
  EyeOff,
  CheckCircle2,
  Clock3,
  KeyRound,
  Trash2,
  RotateCcw,
} from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { Icon as UiIcon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatPrice } from '@/lib/listing-form';
import {
  deleteListing,
  fetchMyListings,
  fetchOwnerAccess,
  setListingStatus,
  type OwnerListing,
  type StoredListingStatus,
} from '@/lib/listings';
import { useSession } from '@/providers/session-provider';

type ListingStatus = StoredListingStatus;

const filters = [
  { label: 'Toutes', value: 'all' },
  { label: 'Publiées', value: 'published' },
  { label: 'Brouillons', value: 'draft' },
  { label: 'Louées', value: 'rented' },
] as const;

function StatusBadge({ status }: { status: string }) {
  const config = {
    published: {
      label: 'Publiée',
      background: 'bg-green-100 dark:bg-green-500/15',
      color: 'text-green-700 dark:text-green-300',
      icon: CheckCircle2,
    },
    draft: {
      label: 'Brouillon',
      background: 'bg-amber-100 dark:bg-amber-500/15',
      color: 'text-amber-700 dark:text-amber-300',
      icon: Clock3,
    },
    rented: {
      label: 'Louée',
      background: 'bg-blue-100 dark:bg-blue-500/15',
      color: 'text-blue-700 dark:text-blue-300',
      icon: KeyRound,
    },
  }[status as ListingStatus] ?? {
    label: status,
    background: 'bg-muted',
    color: 'text-foreground',
    icon: Clock3,
  };

  const Icon = config.icon;

  return (
    <View
      className={`flex-row items-center gap-1 self-start rounded-full px-3 py-1 ${config.background}`}
    >
      <UiIcon as={Icon} className={`size-3.5 ${config.color}`} />
      <Text className={`text-xs font-semibold ${config.color}`}>
        {config.label}
      </Text>
    </View>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof Home;
}) {
  return (
    <View className="flex-1 rounded-2xl border border-border bg-card p-4">
      <View className="mb-2 h-9 w-9 items-center justify-center rounded-xl bg-secondary">
        <UiIcon as={Icon} className="size-5 text-primary" />
      </View>

      <Text className="text-2xl font-bold text-foreground">
        {value}
      </Text>

      <Text className="mt-1 text-xs text-muted-foreground">
        {label}
      </Text>
    </View>
  );
}

export default function MyListingsScreen() {
  const { session } = useSession();
  const userId = session?.user.id;

  const [listings, setListings] = useState<OwnerListing[]>([]);
  const [activeFilter, setActiveFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ownerModeEnabled, setOwnerModeEnabled] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      return;
    }
    setError(null);
    const [accessResult, listingsResult] = await Promise.all([
      fetchOwnerAccess(userId),
      fetchMyListings(userId),
    ]);
    if (accessResult.ok) {
      setOwnerModeEnabled(
        accessResult.data.ownerModeEnabled && accessResult.data.accountActive,
      );
    }
    if (listingsResult.ok) {
      setListings(listingsResult.data);
    } else {
      setError(listingsResult.message);
    }
    setIsLoading(false);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function refresh() {
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  }

  const filteredListings = useMemo(() => {
    if (activeFilter === 'all') {
      return listings;
    }

    return listings.filter(
      (listing) => listing.status === activeFilter,
    );
  }, [listings, activeFilter]);

  const publishedCount = listings.filter(
    (listing) => listing.status === 'published',
  ).length;

  const draftCount = listings.filter(
    (listing) => listing.status === 'draft',
  ).length;

  const rentedCount = listings.filter(
    (listing) => listing.status === 'rented',
  ).length;

  async function changeStatus(listing: OwnerListing, status: ListingStatus) {
    setBusyId(listing.id);
    const result = await setListingStatus(listing.id, status);
    setBusyId(null);
    if (!result.ok) {
      Alert.alert('Action impossible', result.message);
      return;
    }
    setListings((current) =>
      current.map((item) =>
        item.id === listing.id ? { ...item, status } : item,
      ),
    );
  }

  const toggleVisibility = (listing: OwnerListing) => {
    changeStatus(
      listing,
      listing.status === 'published' ? 'draft' : 'published',
    );
  };

  const toggleRented = (listing: OwnerListing) => {
    if (listing.status === 'rented') {
      changeStatus(listing, 'published');
      return;
    }
    Alert.alert(
      'Marquer comme louée',
      `« ${listing.title} » ne sera plus visible dans la recherche.`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Confirmer', onPress: () => changeStatus(listing, 'rented') },
      ],
    );
  };

  const handleEdit = (listing: OwnerListing) => {
    router.push({ pathname: '/create-listing', params: { id: listing.id } });
  };

  const handleDelete = (listing: OwnerListing) => {
    Alert.alert(
      "Supprimer l'annonce",
      `« ${listing.title} » et ses photos seront supprimées définitivement.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setBusyId(listing.id);
            const result = await deleteListing(listing);
            setBusyId(null);
            if (!result.ok) {
              Alert.alert('Suppression impossible', result.message);
              return;
            }
            setListings((current) =>
              current.filter((item) => item.id !== listing.id),
            );
          },
        },
      ],
    );
  };

  if (!userId) {
    return (
      <EmptyState
        icon={Home}
        title="Vos annonces"
        description="Connectez-vous pour publier et gérer vos logements."
      >
        <Button onPress={() => router.push('/sign-in')}>
          <Text>Se connecter</Text>
        </Button>
      </EmptyState>
    );
  }

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color="#168F75" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingTop: 56, paddingBottom: 35 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={refresh} />
        }
      >
        {/* Header */}
        <View className="mb-6">
          <Text className="text-2xl font-bold text-foreground">
            Mes annonces
          </Text>

          <Text className="mt-1 text-sm text-muted-foreground">
            Gérez vos biens immobiliers en un seul endroit.
          </Text>
        </View>

        {/* Statistics */}
        <View className="mb-6 flex-row gap-3">
          <StatCard
            label="Publiées"
            value={publishedCount}
            icon={CheckCircle2}
          />

          <StatCard
            label="Brouillons"
            value={draftCount}
            icon={Clock3}
          />

          <StatCard
            label="Louées"
            value={rentedCount}
            icon={KeyRound}
          />
        </View>

        {error && (
          <View className="mb-6 rounded-2xl border border-red-100 dark:border-red-500/30 bg-red-50 dark:bg-red-500/15 p-4">
            <Text className="text-sm text-red-700 dark:text-red-300">{error}</Text>
            <Pressable onPress={refresh} className="mt-2 self-start">
              <Text className="text-sm font-semibold text-red-700 dark:text-red-300 underline">
                Réessayer
              </Text>
            </Pressable>
          </View>
        )}

        {!ownerModeEnabled && (
          <View className="mb-6 rounded-2xl border border-amber-100 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 p-4">
            <Text className="text-sm text-amber-800 dark:text-amber-200">
              Activez le mode propriétaire dans votre profil pour publier une
              annonce.
            </Text>
            <Pressable
              onPress={() => router.push('/profile')}
              className="mt-2 self-start"
            >
              <Text className="text-sm font-semibold text-amber-800 dark:text-amber-200 underline">
                Aller au profil
              </Text>
            </Pressable>
          </View>
        )}

        {/* Create listing */}
        <Pressable
          disabled={!ownerModeEnabled}
          onPress={() => router.push('/create-listing')}
          className={`mb-6 flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-4 active:opacity-80 ${
            ownerModeEnabled ? '' : 'opacity-50'
          }`}
        >
          <UiIcon as={Plus} className="size-5 text-primary-foreground" />

          <Text className="font-bold text-primary-foreground">
            Créer une annonce
          </Text>
        </Pressable>

        {/* Filters */}
        <View className="mb-5">
          <Text className="mb-3 text-base font-bold text-foreground">
            Toutes mes propriétés
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {filters.map((filter) => {
              const selected = activeFilter === filter.value;

              return (
                <Pressable
                  key={filter.value}
                  onPress={() => setActiveFilter(filter.value)}
                  className={`rounded-full border px-4 py-2 ${
                    selected
                      ? 'border-primary bg-primary'
                      : 'border-border bg-card'
                  }`}
                >
                  <Text
                    className={`text-sm font-semibold ${
                      selected ? 'text-primary-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    {filter.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Listings */}
        {filteredListings.length === 0 ? (
          <View className="items-center rounded-2xl border border-border bg-card px-5 py-10">
            <UiIcon as={Home} className="size-10 text-muted-foreground" />

            <Text className="mt-3 text-base font-bold text-foreground">
              Aucune annonce
            </Text>

            <Text className="mt-1 text-center text-sm text-muted-foreground">
              {listings.length === 0
                ? 'Créez votre première annonce pour la voir ici.'
                : 'Aucune propriété ne correspond à ce filtre.'}
            </Text>
          </View>
        ) : (
          <View className="gap-4">
            {filteredListings.map((listing) => (
              <View
                key={listing.id}
                className="overflow-hidden rounded-2xl border border-border bg-card"
              >
                {listing.photoUrls[0] ? (
                  <Image
                    source={{ uri: listing.photoUrls[0] }}
                    className="h-36 w-full bg-secondary"
                    resizeMode="cover"
                  />
                ) : (
                  <View className="h-36 items-center justify-center bg-secondary">
                    <UiIcon as={Home} className="size-12 text-primary" />

                    <Text className="mt-2 text-xs text-muted-foreground">
                      Photo du logement
                    </Text>
                  </View>
                )}

                {/* Details */}
                <View className="p-4">
                  <View className="mb-2 flex-row items-start justify-between gap-2">
                    <View className="flex-1">
                      <Text className="text-base font-bold text-foreground">
                        {listing.title}
                      </Text>

                      <View className="mt-1 flex-row items-center gap-1">
                        <UiIcon as={MapPin} className="size-3.5 text-muted-foreground" />

                        <Text className="text-xs text-muted-foreground">
                          {listing.neighbourhood}, {listing.city}
                        </Text>
                      </View>
                    </View>

                    <StatusBadge status={listing.status} />
                  </View>

                  <Text className="mb-3 text-xl font-bold text-primary">
                    {formatPrice(listing.monthlyRent)}
                    <Text className="text-xs font-normal text-muted-foreground">
                      {' '} / mois
                    </Text>
                  </Text>

                  <View className="mb-4 flex-row flex-wrap gap-4">
                    <View className="flex-row items-center gap-1">
                      <UiIcon as={Maximize} className="size-4 text-muted-foreground" />
                      <Text className="text-xs text-muted-foreground">
                        {listing.surfaceArea} m²
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-1">
                      <UiIcon as={BedDouble} className="size-4 text-muted-foreground" />
                      <Text className="text-xs text-muted-foreground">
                        {listing.bedrooms} chambres
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-1">
                      <UiIcon as={Bath} className="size-4 text-muted-foreground" />
                      <Text className="text-xs text-muted-foreground">
                        {listing.bathrooms} SDB
                      </Text>
                    </View>
                  </View>

                  {busyId === listing.id ? (
                    <View className="items-center py-3">
                      <ActivityIndicator color="#168F75" />
                    </View>
                  ) : (
                    <View className="gap-2">
                      <View className="flex-row gap-2">
                        <Pressable
                          onPress={() => handleEdit(listing)}
                          className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-border py-3 active:bg-muted"
                        >
                          <UiIcon as={Pencil} className="size-4 text-foreground" />

                          <Text className="text-sm font-semibold text-foreground">
                            Modifier
                          </Text>
                        </Pressable>

                        {listing.status !== 'rented' && (
                          <Pressable
                            onPress={() => toggleVisibility(listing)}
                            className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-secondary py-3 active:opacity-70"
                          >
                            {listing.status === 'published' ? (
                              <UiIcon as={EyeOff} className="size-4 text-primary" />
                            ) : (
                              <UiIcon as={Eye} className="size-4 text-primary" />
                            )}

                            <Text className="text-sm font-semibold text-primary">
                              {listing.status === 'published'
                                ? 'Masquer'
                                : 'Publier'}
                            </Text>
                          </Pressable>
                        )}
                      </View>

                      <View className="flex-row gap-2">
                        {listing.status !== 'draft' && (
                          <Pressable
                            onPress={() => toggleRented(listing)}
                            className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 py-3 active:opacity-70"
                          >
                            {listing.status === 'rented' ? (
                              <UiIcon as={RotateCcw} className="size-4 text-blue-700 dark:text-blue-300" />
                            ) : (
                              <UiIcon as={KeyRound} className="size-4 text-blue-700 dark:text-blue-300" />
                            )}
                            <Text className="text-sm font-semibold text-blue-700 dark:text-blue-300">
                              {listing.status === 'rented'
                                ? 'Remettre en location'
                                : 'Marquer louée'}
                            </Text>
                          </Pressable>
                        )}

                        <Pressable
                          onPress={() => handleDelete(listing)}
                          className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-red-50 dark:bg-red-500/15 py-3 active:opacity-70"
                        >
                          <UiIcon as={Trash2} className="size-4 text-red-600 dark:text-red-400" />
                          <Text className="text-sm font-semibold text-red-600 dark:text-red-400">
                            Supprimer
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
