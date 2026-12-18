import { Text } from '@/components/ui/text';
import { formatPrice } from '@/lib/listing-form';
import type { OwnerListing } from '@/lib/listings';
import { View } from 'react-native';

type CostLine = { label: string; amount: number | null; note?: string };

/**
 * Money needed to move in, computed from the listing's real data.
 * Unknown amounts (null) are shown as "Non renseigné" and are NOT counted as 0:
 * the total then says it is incomplete.
 */
function computeMoveInCost(listing: OwnerListing) {
  const lines: CostLine[] = [{ label: 'Premier mois de loyer', amount: listing.monthlyRent }];

  if (listing.chargesIncluded !== true && listing.monthlyCharges > 0) {
    lines.push({ label: 'Charges du premier mois', amount: listing.monthlyCharges });
  }
  lines.push({ label: 'Caution', amount: listing.deposit, note: 'Restituée en fin de bail selon le contrat' });
  lines.push({ label: "Frais d'agence", amount: listing.agencyFee });

  const known = lines.filter((line) => line.amount != null);
  const total = known.reduce((sum, line) => sum + (line.amount ?? 0), 0);
  const isComplete = known.length === lines.length;
  return { lines, total, isComplete };
}

function MoveInCostSummary({ listing }: { listing: OwnerListing }) {
  const { lines, total, isComplete } = computeMoveInCost(listing);
  const monthly = listing.monthlyRent + (listing.chargesIncluded === true ? 0 : listing.monthlyCharges);

  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <View className="gap-1">
        <Text className="text-lg font-bold text-foreground">Budget d’emménagement</Text>
        <Text className="text-xs text-muted-foreground">Montant à prévoir pour entrer dans le logement.</Text>
      </View>

      {lines.map((line) => (
        <View key={line.label} className="gap-0.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-muted-foreground">{line.label}</Text>
            <Text className={`text-sm font-semibold ${line.amount == null ? 'text-muted-foreground' : 'text-foreground'}`}>
              {line.amount == null ? 'Non renseigné' : formatPrice(line.amount)}
            </Text>
          </View>
          {line.note && <Text className="text-[11px] text-muted-foreground">{line.note}</Text>}
        </View>
      ))}

      <View className="h-px bg-border" />
      <View className="flex-row items-center justify-between">
        <Text className="font-bold text-foreground">{isComplete ? 'Total à prévoir' : 'Total connu'}</Text>
        <Text className="text-lg font-bold text-primary">
          {isComplete ? '' : 'au moins '}
          {formatPrice(total)}
        </Text>
      </View>
      {!isComplete && (
        <Text className="text-xs text-muted-foreground">
          Certains montants ne sont pas renseignés par le propriétaire : demandez-les avant de vous engager.
        </Text>
      )}

      <View className="rounded-xl bg-muted px-3 py-2">
        <Text className="text-xs text-muted-foreground">
          Ensuite, chaque mois : <Text className="text-xs font-semibold text-foreground">{formatPrice(monthly)}</Text>
          {listing.chargesIncluded === true
            ? ' (charges comprises)'
            : listing.monthlyCharges > 0
              ? ' (loyer + charges)'
              : ''}
        </Text>
      </View>
    </View>
  );
}

export { MoveInCostSummary, computeMoveInCost };
