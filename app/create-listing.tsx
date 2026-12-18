
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  Camera,
  Check,
  FileText,
  Home,
  ImagePlus,
  MapPin,
  Trash2,
} from 'lucide-react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { EmptyState } from '@/components/empty-state';
import { LocationPicker } from '@/components/location-picker';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import {
  AMENITY_LABELS,
  EMPTY_LISTING_FORM,
  PROPERTY_TYPE_LABELS,
  todayIso,
  upcomingMonthStarts,
  listingToForm,
  validateListingForm,
  type ListingFormValues,
} from '@/lib/listing-form';
import {
  MAX_PHOTOS,
  fetchListing,
  fetchPrivateDetails,
  saveListing,
  type PhotoInput,
} from '@/lib/listings';
import { useSession } from '@/providers/session-provider';
import type { Amenity, PropertyType } from '@/types/listing';

type FormData = ListingFormValues;

function photoKey(photo: PhotoInput) {
  return photo.kind === 'existing' ? photo.path : photo.uri;
}

function photoUri(photo: PhotoInput) {
  return photo.kind === 'existing' ? photo.url : photo.uri;
}

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
  multiline?: boolean;
}) {
  return (
    <View className="mb-4">
      <Text className="mb-2 font-semibold text-foreground">
        {label}
      </Text>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={keyboardType}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        className={`rounded-xl border border-border bg-card px-4 text-foreground ${
          multiline ? 'min-h-28 py-3' : 'h-12'
        }`}
      />
    </View>
  );
}

export default function CreateListingScreen() {
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const isEditing = typeof editId === 'string' && editId.length > 0;
  const { session } = useSession();
  const userId = session?.user.id;
  const colors = useThemeColors();
  const monthStarts = upcomingMonthStarts(6);

  const [form, setForm] = useState<FormData>(EMPTY_LISTING_FORM);
  const [photos, setPhotos] = useState<PhotoInput[]>([]);
  const [previousPhotoPaths, setPreviousPhotoPaths] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(isEditing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingAs, setSavingAs] = useState<'draft' | 'published' | null>(null);

  useEffect(() => {
    if (!isEditing || !userId) {
      return;
    }
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      setLoadError(null);
      const [listingResult, addressResult] = await Promise.all([
        fetchListing(editId),
        fetchPrivateDetails(editId),
      ]);
      if (cancelled) {
        return;
      }
      if (!listingResult.ok || !addressResult.ok) {
        setLoadError(
          !listingResult.ok
            ? listingResult.message
            : !addressResult.ok
              ? addressResult.message
              : null,
        );
      } else if (!listingResult.data || listingResult.data.ownerId !== userId) {
        setLoadError("Cette annonce n'existe pas ou ne vous appartient pas.");
      } else {
        const listing = listingResult.data;
        setForm(listingToForm(listing, addressResult.data.exactAddress, addressResult.data.location));
        setPhotos(
          listing.photos.map((photo) => ({
            kind: 'existing' as const,
            path: photo.path,
            url: photo.url,
          })),
        );
        setPreviousPhotoPaths(listing.photos.map((photo) => photo.path));
      }
      setIsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [editId, isEditing, userId]);

  function updateField<K extends keyof FormData>(
    key: K,
    value: FormData[K],
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  async function selectPhotos() {
    if (photos.length >= MAX_PHOTOS) {
      Alert.alert(
        'Limite atteinte',
        `Vous pouvez ajouter ${MAX_PHOTOS} photos maximum.`,
      );
      return;
    }

    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        'Permission nécessaire',
        'Autorisez l’accès à votre galerie pour ajouter des photos.',
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.7,
    });

    if (!result.canceled) {
      const selected: PhotoInput[] = result.assets.map((asset) => ({
        kind: 'new',
        uri: asset.uri,
        mimeType: asset.mimeType,
      }));

      setPhotos((previous) =>
        [...previous, ...selected].slice(0, MAX_PHOTOS),
      );
    }
  }

  function removePhoto(key: string) {
    setPhotos((previous) =>
      previous.filter((photo) => photoKey(photo) !== key),
    );
  }

  async function submit(status: 'draft' | 'published') {
    if (!userId || savingAs) {
      return;
    }

    const validation = validateListingForm(form, photos.length, MAX_PHOTOS);
    if (!validation.ok) {
      Alert.alert(validation.title, validation.message);
      return;
    }

    setSavingAs(status);
    const result = await saveListing({
      ownerId: userId,
      listingId: isEditing ? editId : undefined,
      values: validation.values,
      photos,
      previousPhotoPaths,
      status,
    });
    setSavingAs(null);

    if (!result.ok) {
      Alert.alert('Enregistrement impossible', result.message);
      return;
    }

    Alert.alert(
      status === 'published' ? 'Annonce publiée' : 'Brouillon enregistré',
      status === 'published'
        ? 'Votre annonce est maintenant visible dans la recherche.'
        : 'Votre annonce est enregistrée. Vous pourrez la publier plus tard.',
    );
    router.back();
  }

  if (!userId) {
    return (
      <EmptyState
        icon={Home}
        title="Connexion requise"
        description="Connectez-vous pour publier et gérer vos annonces."
      >
        <Button onPress={() => router.replace('/sign-in')}>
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

  if (loadError) {
    return (
      <EmptyState
        icon={Home}
        title="Annonce indisponible"
        description={loadError}
      >
        <Button variant="secondary" onPress={() => router.back()}>
          <Text>Retour</Text>
        </Button>
      </EmptyState>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <View className="flex-row items-center border-b border-border px-5 pb-3 pt-12">
        <Pressable
          onPress={() => router.back()}
          className="mr-3 rounded-full bg-secondary p-2"
        >
          <ArrowLeft size={21} color={colors.foreground} />
        </Pressable>

        <View className="flex-1">
          <Text className="text-xl font-bold text-foreground">
            {isEditing ? "Modifier l'annonce" : 'Nouvelle annonce'}
          </Text>
          <Text className="text-xs text-muted-foreground">
            Présentez votre bien immobilier
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 45 }}
      >
        {/* Photos */}
        <View className="mb-6">
          <Text className="mb-2 text-lg font-bold text-foreground">
            Photos du logement
          </Text>

          <Text className="mb-3 text-sm text-muted-foreground">
            Ajoutez jusqu’à {MAX_PHOTOS} photos de bonne qualité. La première sert de couverture.
          </Text>

          <Pressable
            onPress={selectPhotos}
            className="items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-secondary py-7"
          >
            <ImagePlus size={32} color="#168F75" />
            <Text className="mt-2 font-bold text-primary">
              Ajouter des photos
            </Text>
            <Text className="mt-1 text-xs text-muted-foreground">
              {photos.length}/{MAX_PHOTOS} photos sélectionnées
            </Text>
          </Pressable>

          {photos.length > 0 && (
            <View className="mt-3 flex-row flex-wrap gap-3">
              {photos.map((photo) => (
                <View key={photoKey(photo)} className="relative">
                  <Image
                    source={{ uri: photoUri(photo) }}
                    className="h-24 w-24 rounded-xl"
                  />

                  <Pressable
                    onPress={() => removePhoto(photoKey(photo))}
                    className="absolute right-1 top-1 rounded-full bg-white p-1"
                  >
                    <Trash2 size={15} color="#DC2626" />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* General information */}
        <View className="mb-6">
          <Text className="mb-4 text-lg font-bold text-foreground">
            Informations générales
          </Text>

          <FormField
            label="Titre de l'annonce *"
            value={form.title}
            onChangeText={(value) => updateField('title', value)}
            placeholder="Ex : Appartement moderne à louer"
          />

          <FormField
            label="Description *"
            value={form.description}
            onChangeText={(value) => updateField('description', value)}
            placeholder="Décrivez votre logement..."
            multiline
          />

          <Text className="mb-3 font-semibold text-foreground">
            Type de logement *
          </Text>

          <View className="mb-4">
            <ChoiceChips<PropertyType>
              value={form.propertyType}
              onChange={(value) => updateField('propertyType', value)}
              options={(Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]).map((type) => ({
                label: PROPERTY_TYPE_LABELS[type],
                value: type,
              }))}
            />
          </View>
        </View>

        {/* Location */}
        <View className="mb-6">
          <Text className="mb-4 text-lg font-bold text-foreground">
            Localisation
          </Text>

          <FormField
            label="Ville *"
            value={form.city}
            onChangeText={(value) => updateField('city', value)}
            placeholder="Ex : Oujda"
          />

          <FormField
            label="Quartier *"
            value={form.neighbourhood}
            onChangeText={(value) => updateField('neighbourhood', value)}
            placeholder="Ex : Centre-ville"
          />

          <FormField
            label="Adresse exacte"
            value={form.exactAddress}
            onChangeText={(value) => updateField('exactAddress', value)}
            placeholder="Adresse du logement"
          />

          <Text className="-mt-2 text-xs text-muted-foreground">
            L'adresse exacte reste privée : seuls la ville et le quartier
            sont visibles dans la recherche.
          </Text>

          <Text className="mb-2 mt-5 font-semibold text-foreground">
            Position sur la carte
          </Text>
          <LocationPicker
            value={form.location}
            onChange={(value) => updateField('location', value)}
            city={form.city}
            neighbourhood={form.neighbourhood}
            address={form.exactAddress}
          />
        </View>

        {/* Price */}
        <View className="mb-6">
          <Text className="mb-4 text-lg font-bold text-foreground">
            Prix et charges
          </Text>

          <FormField
            label="Loyer mensuel (DH) *"
            value={form.monthlyRent}
            onChangeText={(value) => updateField('monthlyRent', value)}
            placeholder="Ex : 3500"
            keyboardType="decimal-pad"
          />

          <FormField
            label="Charges mensuelles (DH)"
            value={form.monthlyCharges}
            onChangeText={(value) => updateField('monthlyCharges', value)}
            placeholder="0"
            keyboardType="decimal-pad"
          />

          <FormField
            label="Caution (DH)"
            value={form.deposit}
            onChangeText={(value) => updateField('deposit', value)}
            placeholder="0"
            keyboardType="decimal-pad"
          />

          <FormField
            label="Frais d'agence (DH)"
            value={form.agencyFee}
            onChangeText={(value) => updateField('agencyFee', value)}
            placeholder="Laisser vide si non précisé · 0 si aucun"
            keyboardType="decimal-pad"
          />

          <Text className="mb-2 font-semibold text-foreground">
            Charges comprises dans le loyer
          </Text>
          <ChoiceChips<boolean | null>
            value={form.chargesIncluded}
            onChange={(value) => updateField('chargesIncluded', value)}
            options={[
              { label: 'Non précisé', value: null },
              { label: 'Oui', value: true },
              { label: 'Non', value: false },
            ]}
          />
        </View>

        {/* Availability */}
        <View className="mb-6">
          <Text className="mb-4 text-lg font-bold text-foreground">
            Disponibilité et durée
          </Text>

          <Text className="mb-2 font-semibold text-foreground">
            Disponible à partir de
          </Text>
          <View className="mb-4">
            <ChoiceChips<string>
              value={
                form.availableFrom !== '' && form.availableFrom <= todayIso()
                  ? 'now'
                  : form.availableFrom
              }
              onChange={(value) =>
                updateField('availableFrom', value === 'now' ? todayIso() : value)
              }
              options={[
                { label: 'Non précisé', value: '' },
                { label: 'Immédiatement', value: 'now' },
                ...monthStarts.map((month) => ({ label: month.label, value: month.iso })),
              ]}
            />
          </View>

          <FormField
            label="Durée minimale de location (mois)"
            value={form.minLeaseMonths}
            onChangeText={(value) => updateField('minLeaseMonths', value)}
            placeholder="Ex : 6 · laisser vide si aucune"
            keyboardType="numeric"
          />
        </View>

        {/* Amenities */}
        <View className="mb-6">
          <Text className="mb-4 text-lg font-bold text-foreground">
            Équipements
          </Text>
          <ChoiceChips<Amenity>
            value={form.amenities}
            onChange={(amenity) =>
              updateField(
                'amenities',
                form.amenities.includes(amenity)
                  ? form.amenities.filter((item) => item !== amenity)
                  : [...form.amenities, amenity],
              )
            }
            options={(Object.keys(AMENITY_LABELS) as Amenity[]).map((amenity) => ({
              label: AMENITY_LABELS[amenity],
              value: amenity,
            }))}
          />
        </View>

        {/* Details */}
        <View className="mb-6">
          <Text className="mb-4 text-lg font-bold text-foreground">
            Caractéristiques
          </Text>

          <FormField
            label="Surface (m²) *"
            value={form.surfaceArea}
            onChangeText={(value) => updateField('surfaceArea', value)}
            placeholder="Ex : 95"
            keyboardType="decimal-pad"
          />

          <FormField
            label="Nombre de chambres"
            value={form.bedrooms}
            onChangeText={(value) => updateField('bedrooms', value)}
            placeholder="1"
            keyboardType="numeric"
          />

          <FormField
            label="Nombre de salles de bain"
            value={form.bathrooms}
            onChangeText={(value) => updateField('bathrooms', value)}
            placeholder="1"
            keyboardType="numeric"
          />

          <FormField
            label="Étage"
            value={form.floor}
            onChangeText={(value) => updateField('floor', value)}
            placeholder="Ex : 2"
            keyboardType="numeric"
          />

          <Pressable
            onPress={() =>
              updateField('isFurnished', !form.isFurnished)
            }
            className="flex-row items-center justify-between rounded-xl border border-border bg-card p-4"
          >
            <View className="flex-row items-center gap-2">
              <Home size={19} color="#168F75" />
              <Text className="font-semibold text-foreground">
                Logement meublé
              </Text>
            </View>

            <View
              className={`h-6 w-6 items-center justify-center rounded-md border ${
                form.isFurnished
                  ? 'border-primary bg-primary'
                  : 'border-border'
              }`}
            >
              {form.isFurnished && (
                <Check size={16} color="#FFFFFF" />
              )}
            </View>
          </Pressable>
        </View>

        <Pressable
          onPress={() => submit('published')}
          disabled={savingAs !== null}
          className={`flex-row items-center justify-center gap-2 rounded-xl bg-primary py-4 ${
            savingAs ? 'opacity-60' : ''
          }`}
        >
          {savingAs === 'published' ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Check size={20} color="#FFFFFF" />
          )}
          <Text className="font-bold text-white">
            {savingAs === 'published' ? 'Publication…' : 'Publier'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => submit('draft')}
          disabled={savingAs !== null}
          className={`mt-3 flex-row items-center justify-center gap-2 rounded-xl border border-border bg-card py-4 ${
            savingAs ? 'opacity-60' : ''
          }`}
        >
          {savingAs === 'draft' ? (
            <ActivityIndicator color="#168F75" />
          ) : (
            <FileText size={20} color="#168F75" />
          )}
          <Text className="font-bold text-primary">
            {savingAs === 'draft'
              ? 'Enregistrement…'
              : 'Enregistrer en brouillon'}
          </Text>
        </Pressable>

        <Text className="mt-3 text-center text-xs text-muted-foreground">
          * Champs obligatoires
        </Text>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
