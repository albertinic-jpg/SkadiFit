import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useTheme } from '../theme/ThemeContext';
import TreinoAtivoModal from './TreinoAtivoModal';

const DIAS_SEMANA = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

interface Rotina {
  id: string;
  nome_modelo: string;
  descricao: string | null;
  rotina_exercicios?: { id: string }[];
}

interface AgendaItem {
  dia_semana: number;
  rotina_id: string | null;
}

export default function HojeTab() {
  const { colors } = useTheme();
  const hojeIndex = new Date().getDay(); // 0 = Domingo, ..., 6 = Sábado

  const [rotinas, setRotinas] = useState<Rotina[]>([]);
  const [agenda, setAgenda] = useState<AgendaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal de configurar agenda semanal
  const [configOpen, setConfigOpen] = useState(false);
  const [diaEditando, setDiaEditando] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Modal de treino ativo
  const [treinoAtivoOpen, setTreinoAtivoOpen] = useState(false);

  const carregarDados = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const [{ data: rotData }, { data: agData, error: agErr }] = await Promise.all([
      supabase
        .from('treinos_rotinas')
        .select('id, nome_modelo, descricao, rotina_exercicios ( id )')
        .order('criado_em', { ascending: true }),
      supabase
        .from('agenda_semanal')
        .select('dia_semana, rotina_id')
        .eq('usuario_id', user.id),
    ]);

    if (agErr) {
      Alert.alert('Erro ao carregar agenda', agErr.message);
    }

    setRotinas((rotData as Rotina[]) || []);
    setAgenda((agData as AgendaItem[]) || []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  async function handleDefinirDia(dia: number, rotinaId: string | null) {
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSaving(false);
      return;
    }

    const { error } = await supabase.from('agenda_semanal').upsert(
      {
        usuario_id: user.id,
        dia_semana: dia,
        rotina_id: rotinaId,
        atualizado_em: new Date().toISOString(),
      },
      { onConflict: 'usuario_id,dia_semana' }
    );

    setSaving(false);

    if (error) {
      Alert.alert('Erro ao salvar agenda', error.message);
    } else {
      setDiaEditando(null);
      carregarDados();
    }
  }

  const getRotinaDoDia = (dia: number): Rotina | null => {
    const item = agenda.find((a) => a.dia_semana === dia);
    if (!item?.rotina_id) return null;
    return rotinas.find((r) => r.id === item.rotina_id) || null;
  };

  const treinoHoje = getRotinaDoDia(hojeIndex);
  const qtdExerciciosHoje = treinoHoje?.rotina_exercicios?.length || 0;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              carregarDados();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Treino de Hoje
          </Text>
          <TouchableOpacity
            style={[
              styles.smallOutlineBtn,
              { borderColor: colors.cardBorder, backgroundColor: colors.card },
            ]}
            onPress={() => setConfigOpen(true)}
          >
            <Ionicons name="calendar-outline" size={14} color={colors.primary} />
            <Text style={[styles.smallOutlineText, { color: colors.text }]}>
              Agenda
            </Text>
          </TouchableOpacity>
        </View>

        {/* Card principal do treino do dia */}
        {treinoHoje ? (
          <View
            style={[
              styles.heroCard,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.dayBadge, { color: colors.primary }]}>
              {DIAS_SEMANA[hojeIndex].toUpperCase()}
            </Text>
            <Text style={[styles.heroTitle, { color: colors.text }]}>
              {treinoHoje.nome_modelo}
            </Text>
            <Text style={[styles.heroSub, { color: colors.textMuted }]}>
              {treinoHoje.descricao ? `${treinoHoje.descricao} • ` : ''}
              {qtdExerciciosHoje}{' '}
              {qtdExerciciosHoje === 1 ? 'exercício' : 'exercícios'}
            </Text>

            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
              onPress={() => setTreinoAtivoOpen(true)}
            >
              <Ionicons name="play" size={18} color={colors.primaryText} />
              <Text
                style={[styles.primaryButtonText, { color: colors.primaryText }]}
              >
                Iniciar Treino
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Ionicons name="bed-outline" size={38} color={colors.primary} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Dia de descanso (ou sem treino definido)
            </Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              Toque em "Agenda" acima para vincular um modelo de treino a{' '}
              {DIAS_SEMANA[hojeIndex]}.
            </Text>
          </View>
        )}

        {/* Resumo rápido da semana */}
        <Text style={[styles.weekTitle, { color: colors.text }]}>
          Sua Semana
        </Text>
        <View
          style={[
            styles.weekCard,
            { backgroundColor: colors.card, borderColor: colors.cardBorder },
          ]}
        >
          {DIAS_SEMANA.map((diaNome, idx) => {
            const r = getRotinaDoDia(idx);
            const isHoje = idx === hojeIndex;
            return (
              <TouchableOpacity
                key={diaNome}
                style={[
                  styles.weekRow,
                  idx < 6 && {
                    borderBottomWidth: 1,
                    borderBottomColor: colors.cardBorder,
                  },
                ]}
                onPress={() => setDiaEditando(idx)}
              >
                <View style={styles.weekLeft}>
                  <Text
                    style={[
                      styles.weekDay,
                      {
                        color: isHoje ? colors.primary : colors.text,
                        fontWeight: isHoje ? '700' : '500',
                      },
                    ]}
                  >
                    {diaNome}
                    {isHoje ? ' (Hoje)' : ''}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.weekRoutine,
                    { color: r ? colors.text : colors.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  {r ? r.nome_modelo : 'Descanso'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Modal para escolher o treino de um dia específico */}
      <Modal
        visible={diaEditando !== null || configOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setDiaEditando(null);
          setConfigOpen(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {diaEditando !== null
                ? `Treino para ${DIAS_SEMANA[diaEditando]}`
                : 'Escolha um dia na lista'}
            </Text>

            {diaEditando === null ? (
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Feche este aviso e toque diretamente em qualquer dia da semana em "Sua Semana" para alterar o treino.
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 320 }}>
                <TouchableOpacity
                  style={[
                    styles.optionItem,
                    { borderColor: colors.cardBorder },
                  ]}
                  disabled={saving}
                  onPress={() => handleDefinirDia(diaEditando, null)}
                >
                  <Ionicons
                    name="bed-outline"
                    size={18}
                    color={colors.textMuted}
                  />
                  <Text style={[styles.optionText, { color: colors.text }]}>
                    Descanso
                  </Text>
                </TouchableOpacity>

                {rotinas.map((r) => (
                  <TouchableOpacity
                    key={r.id}
                    style={[
                      styles.optionItem,
                      { borderColor: colors.cardBorder },
                    ]}
                    disabled={saving}
                    onPress={() => handleDefinirDia(diaEditando, r.id)}
                  >
                    <Ionicons
                      name="barbell-outline"
                      size={18}
                      color={colors.primary}
                    />
                    <Text style={[styles.optionText, { color: colors.text }]}>
                      {r.nome_modelo}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <TouchableOpacity
              style={[styles.modalCloseBtn, { borderColor: colors.cardBorder }]}
              onPress={() => {
                setDiaEditando(null);
                setConfigOpen(false);
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '600' }}>
                Fechar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal de Treino Ativo */}
      <TreinoAtivoModal
        visible={treinoAtivoOpen && !!treinoHoje}
        rotinaId={treinoHoje?.id || null}
        nomeModelo={treinoHoje?.nome_modelo || ''}
        onClose={() => setTreinoAtivoOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 20, gap: 16 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 20, fontWeight: '700' },
  smallOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  smallOutlineText: { fontSize: 13, fontWeight: '600' },
  heroCard: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 8 },
  dayBadge: { fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { fontSize: 24, fontWeight: '800' },
  heroSub: { fontSize: 14, marginBottom: 8 },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 4,
  },
  primaryButtonText: { fontSize: 15, fontWeight: '700' },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  emptySub: { fontSize: 13, textAlign: 'center' },
  weekTitle: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  weekCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  weekLeft: { flexShrink: 0 },
  weekDay: { fontSize: 14 },
  weekRoutine: { fontSize: 13, flex: 1, textAlign: 'right' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 22,
    gap: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  optionText: { fontSize: 15, fontWeight: '600' },
  modalCloseBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
});