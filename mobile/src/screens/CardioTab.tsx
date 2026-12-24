import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useTheme } from '../theme/ThemeContext';

type Modalidade = {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const MODALIDADES: Modalidade[] = [
  { id: 'Esteira', label: 'Esteira', icon: 'walk' },
  { id: 'Bicicleta', label: 'Bicicleta', icon: 'bicycle' },
  { id: 'Corrida ao ar livre', label: 'Corrida', icon: 'footsteps' },
  { id: 'Caminhada ao ar livre', label: 'Caminhada', icon: 'walk-outline' },
  { id: 'Elíptico', label: 'Elíptico', icon: 'fitness' },
  { id: 'Escada', label: 'Escada', icon: 'trending-up' },
  { id: 'Outro', label: 'Outro', icon: 'heart' },
];

interface CardioSessao {
  id: string;
  modalidade: string;
  duracao_min: number;
  distancia_km: number | null;
  observacao: string | null;
  data_sessao: string;
}

export default function CardioTab() {
  const { colors } = useTheme();
  const [sessoes, setSessoes] = useState<CardioSessao[]>([]);
  const [metaSemanal, setMetaSemanal] = useState(120);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal de nova sessão
  const [modalVisible, setModalVisible] = useState(false);
  const [modalidade, setModalidade] = useState<string>('Esteira');
  const [duracao, setDuracao] = useState('30');
  const [distancia, setDistancia] = useState('');
  const [observacao, setObservacao] = useState('');
  const [saving, setSaving] = useState(false);

  const carregarDados = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    // Busca meta semanal
    const { data: plan } = await supabase
      .from('cardio_planejamento')
      .select('meta_semanal_min')
      .eq('usuario_id', user.id)
      .limit(1)
      .maybeSingle();

    if (plan?.meta_semanal_min) {
      setMetaSemanal(plan.meta_semanal_min);
    }

    // Busca sessões da semana (últimos 7 dias)
    const seteDiasAtras = new Date();
    seteDiasAtras.setDate(seteDiasAtras.getDate() - 7);

    const { data: lista, error } = await supabase
      .from('cardio_sessoes')
      .select('*')
      .eq('usuario_id', user.id)
      .gte('data_sessao', seteDiasAtras.toISOString())
      .order('data_sessao', { ascending: false });

    if (error) {
      Alert.alert('Erro ao carregar cardio', error.message);
    } else {
      setSessoes((lista as CardioSessao[]) || []);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  async function handleRegistrarSessao() {
    const min = parseInt(duracao, 10);
    if (!min || min <= 0) {
      Alert.alert('Atenção', 'Informe uma duração válida em minutos.');
      return;
    }

    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSaving(false);
      Alert.alert('Erro', 'Usuário não autenticado.');
      return;
    }

    const distValue = distancia.trim()
      ? parseFloat(distancia.replace(',', '.'))
      : null;

    const { error } = await supabase.from('cardio_sessoes').insert({
      usuario_id: user.id,
      modalidade,
      duracao_min: min,
      distancia_km: distValue,
      observacao: observacao.trim() || null,
    });

    setSaving(false);

    if (error) {
      Alert.alert('Erro ao registrar sessão', error.message);
    } else {
      setDuracao('30');
      setDistancia('');
      setObservacao('');
      setModalVisible(false);
      carregarDados();
    }
  }

  async function handleExcluirSessao(id: string) {
    Alert.alert('Excluir sessão', 'Remover este registro de cardio?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase
            .from('cardio_sessoes')
            .delete()
            .eq('id', id);
          if (error) {
            Alert.alert('Erro ao excluir', error.message);
          } else {
            carregarDados();
          }
        },
      },
    ]);
  }

  const totalMin = sessoes.reduce((acc, s) => acc + (s.duracao_min || 0), 0);
  const progresso = Math.min(100, Math.round((totalMin / metaSemanal) * 100));

  const getIconFor = (nome: string): keyof typeof Ionicons.glyphMap =>
    MODALIDADES.find((m) => m.id === nome)?.icon || 'heart';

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
            Cardio & Aeróbico
          </Text>
          <TouchableOpacity
            style={[styles.smallButton, { backgroundColor: colors.primary }]}
            onPress={() => setModalVisible(true)}
          >
            <Text style={[styles.smallButtonText, { color: colors.primaryText }]}>
              + Sessão
            </Text>
          </TouchableOpacity>
        </View>

        {/* Card da Meta Semanal */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.cardBorder },
          ]}
        >
          <Text style={[styles.cardSubtitle, { color: colors.textMuted }]}>
            Meta Semanal (últimos 7 dias)
          </Text>
          <Text style={[styles.cardTitle, { color: colors.text, fontSize: 26, marginTop: 4 }]}>
            {totalMin} / {metaSemanal}{' '}
            <Text style={{ fontSize: 16, color: colors.textMuted }}>min</Text>
          </Text>
          <View style={[styles.progressBarBg, { backgroundColor: colors.inputBg }]}>
            <View
              style={[
                styles.progressBarFill,
                { backgroundColor: colors.primary, width: `${progresso}%` },
              ]}
            />
          </View>
          <Text style={[styles.progressText, { color: colors.textMuted }]}>
            {progresso}% concluído
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: colors.primary }]}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="heart" size={18} color={colors.primaryText} />
          <Text style={[styles.primaryButtonText, { color: colors.primaryText }]}>
            Registrar Sessão de Cardio
          </Text>
        </TouchableOpacity>

        {/* Histórico recente */}
        <Text style={[styles.historyTitle, { color: colors.text }]}>
          Sessões Recentes
        </Text>

        {sessoes.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Ionicons name="pulse-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              Nenhuma sessão registrada nos últimos 7 dias.
            </Text>
          </View>
        ) : (
          sessoes.map((s) => (
            <View
              key={s.id}
              style={[
                styles.sessionRow,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
              ]}
            >
              <View style={styles.sessionLeft}>
                <View
                  style={[
                    styles.iconCircle,
                    { backgroundColor: colors.inputBg },
                  ]}
                >
                  <Ionicons
                    name={getIconFor(s.modalidade)}
                    size={20}
                    color={colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sessionName, { color: colors.text }]}>
                    {s.modalidade}
                  </Text>
                  <Text style={[styles.sessionMeta, { color: colors.textMuted }]}>
                    {s.duracao_min} min
                    {s.distancia_km ? ` • ${s.distancia_km} km` : ''}
                    {s.observacao ? ` • ${s.observacao}` : ''}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => handleExcluirSessao(s.id)}
                style={{ padding: 6 }}
              >
                <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      {/* Modal de Registrar Sessão */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Registrar Cardio
            </Text>

            <Text style={[styles.label, { color: colors.textMuted }]}>
              Modalidade
            </Text>
            <View style={styles.chipsWrap}>
              {MODALIDADES.map((m) => {
                const active = modalidade === m.id;
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.inputBg,
                        borderColor: active ? colors.primary : colors.cardBorder,
                      },
                    ]}
                    onPress={() => setModalidade(m.id)}
                  >
                    <Ionicons
                      name={m.icon}
                      size={15}
                      color={active ? colors.primaryText : colors.text}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? colors.primaryText : colors.text },
                      ]}
                    >
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={[styles.label, { color: colors.textMuted }]}>
                  Duração (min)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.inputBg,
                      color: colors.text,
                      borderColor: colors.cardBorder,
                    },
                  ]}
                  keyboardType="numeric"
                  placeholder="30"
                  placeholderTextColor={colors.textMuted}
                  value={duracao}
                  onChangeText={setDuracao}
                />
              </View>
              <View style={styles.col}>
                <Text style={[styles.label, { color: colors.textMuted }]}>
                  Distância km (opcional)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.inputBg,
                      color: colors.text,
                      borderColor: colors.cardBorder,
                    },
                  ]}
                  keyboardType="decimal-pad"
                  placeholder="Ex: 4.5"
                  placeholderTextColor={colors.textMuted}
                  value={distancia}
                  onChangeText={setDistancia}
                />
              </View>
            </View>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                  borderColor: colors.cardBorder,
                },
              ]}
              placeholder="Observação opcional (ex: inclinação 5%, ritmo leve)"
              placeholderTextColor={colors.textMuted}
              value={observacao}
              onChangeText={setObservacao}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtnOutline, { borderColor: colors.cardBorder }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>
                  Cancelar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtnPrimary, { backgroundColor: colors.primary }]}
                onPress={handleRegistrarSessao}
                disabled={saving}
              >
                <Text style={{ color: colors.primaryText, fontWeight: '700' }}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 20, gap: 14 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 20, fontWeight: '700' },
  smallButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  smallButtonText: { fontSize: 13, fontWeight: '700' },
  card: { borderRadius: 16, borderWidth: 1, padding: 18 },
  cardSubtitle: { fontSize: 13 },
  cardTitle: { fontSize: 18, fontWeight: '700' },
  progressBarBg: { height: 8, borderRadius: 4, marginTop: 14, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 4 },
  progressText: { fontSize: 12, marginTop: 8, textAlign: 'right' },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  primaryButtonText: { fontSize: 15, fontWeight: '700' },
  historyTitle: { fontSize: 16, fontWeight: '700', marginTop: 6 },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: { fontSize: 13, textAlign: 'center' },
  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  sessionLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionName: { fontSize: 15, fontWeight: '700' },
  sessionMeta: { fontSize: 12, marginTop: 2 },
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
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  label: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 4 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 15 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  modalBtnOutline: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalBtnPrimary: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
});