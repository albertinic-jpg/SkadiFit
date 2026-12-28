import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useTheme } from '../theme/ThemeContext';

interface TreinoSessao {
  id: string;
  nome_modelo: string;
  duracao_seg: number;
  series_concluidas: number;
  series_totais: number;
  finalizado_em: string | null;
  data_inicio?: string | null;
}

interface SerieDetalhe {
  id: string;
  exercicio_nome: string;
  numero_serie: number;
  peso_kg: number | null;
  repeticoes: string | null;
  concluida: boolean;
}

interface RecordePessoal {
  exercicio_nome: string;
  peso_kg: number;
  repeticoes: string | null;
  data: string | null;
}

interface CardioSessao {
  id: string;
  modalidade: string;
  duracao_min: number;
  distancia_km: number | null;
  observacao: string | null;
  data_inicio?: string | null;
  criado_em?: string | null;
}

export default function HistoricoTab() {
  const { colors } = useTheme();
  const [filtro, setFiltro] = useState<'treinos' | 'cardio'>('treinos');
  const [treinos, setTreinos] = useState<TreinoSessao[]>([]);
  const [cardios, setCardios] = useState<CardioSessao[]>([]);
  const [recordes, setRecordes] = useState<RecordePessoal[]>([]);
  const [prsAbertos, setPrsAbertos] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal de detalhes da sessão de treino
  const [sessaoSelecionada, setSessaoSelecionada] = useState<TreinoSessao | null>(null);
  const [seriesDetalhe, setSeriesDetalhe] = useState<SerieDetalhe[]>([]);
  const [loadingSeries, setLoadingSeries] = useState(false);

  const carregarHistorico = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const [{ data: tData, error: tErr }, { data: cData, error: cErr }] =
      await Promise.all([
        supabase
          .from('treino_sessoes')
          .select('id, nome_modelo, duracao_seg, series_concluidas, series_totais, finalizado_em, data_inicio')
          .eq('usuario_id', user.id)
          .order('data_inicio', { ascending: false })
          .limit(30),
        supabase
          .from('cardio_sessoes')
          .select('id, modalidade, duracao_min, distancia_km, observacao, data_inicio')
          .eq('usuario_id', user.id)
          .order('data_inicio', { ascending: false })
          .limit(30),
      ]);

    if (tErr) Alert.alert('Erro ao carregar treinos', tErr.message);
    if (cErr) Alert.alert('Erro ao carregar cardios', cErr.message);

    const treinosLista = (tData as TreinoSessao[]) || [];
    setTreinos(treinosLista);
    setCardios((cData as CardioSessao[]) || []);

    // Calcula Recordes Pessoais (PRs) a partir das sessões carregadas
    if (treinosLista.length > 0) {
      const sessaoIds = treinosLista.map((t) => t.id);
      const dataPorSessao: Record<string, string | null> = {};
      treinosLista.forEach((t) => {
        dataPorSessao[t.id] = t.finalizado_em || t.data_inicio || null;
      });

      const { data: sData } = await supabase
        .from('treino_sessao_series')
        .select('sessao_id, exercicio_nome, peso_kg, repeticoes, concluida')
        .in('sessao_id', sessaoIds)
        .eq('concluida', true)
        .not('peso_kg', 'is', null);

      const mapaPR: Record<string, RecordePessoal> = {};
      (sData || []).forEach((s: any) => {
        const peso = Number(s.peso_kg);
        if (!peso || Number.isNaN(peso)) return;

        const atual = mapaPR[s.exercicio_nome];
        if (!atual || peso > atual.peso_kg) {
          mapaPR[s.exercicio_nome] = {
            exercicio_nome: s.exercicio_nome,
            peso_kg: peso,
            repeticoes: s.repeticoes || null,
            data: dataPorSessao[s.sessao_id] || null,
          };
        }
      });

      const listaPR = Object.values(mapaPR).sort((a, b) =>
        a.exercicio_nome.localeCompare(b.exercicio_nome)
      );
      setRecordes(listaPR);
    } else {
      setRecordes([]);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    carregarHistorico();
  }, [carregarHistorico]);

  async function abrirDetalhes(sessao: TreinoSessao) {
    setSessaoSelecionada(sessao);
    setLoadingSeries(true);

    const { data, error } = await supabase
      .from('treino_sessao_series')
      .select('id, exercicio_nome, numero_serie, peso_kg, repeticoes, concluida')
      .eq('sessao_id', sessao.id)
      .order('exercicio_nome', { ascending: true })
      .order('numero_serie', { ascending: true });

    setLoadingSeries(false);

    if (error) {
      Alert.alert('Erro ao carregar séries', error.message);
      setSeriesDetalhe([]);
      return;
    }

    setSeriesDetalhe((data as SerieDetalhe[]) || []);
  }

  function confirmarExcluirTreino(sessao: TreinoSessao) {
    Alert.alert(
      'Excluir treino?',
      `Tem certeza que deseja excluir "${sessao.nome_modelo}" do histórico?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase
              .from('treino_sessoes')
              .delete()
              .eq('id', sessao.id);

            if (error) {
              Alert.alert('Erro ao excluir treino', error.message);
              return;
            }

            setTreinos((prev) => prev.filter((item) => item.id !== sessao.id));
            if (sessaoSelecionada?.id === sessao.id) {
              setSessaoSelecionada(null);
            }
            carregarHistorico();
          },
        },
      ]
    );
  }

  function confirmarExcluirCardio(cardio: CardioSessao) {
    Alert.alert(
      'Excluir cardio?',
      `Tem certeza que deseja excluir "${cardio.modalidade}" (${cardio.duracao_min} min) do histórico?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase
              .from('cardio_sessoes')
              .delete()
              .eq('id', cardio.id);

            if (error) {
              Alert.alert('Erro ao excluir cardio', error.message);
              return;
            }

            setCardios((prev) => prev.filter((item) => item.id !== cardio.id));
          },
        },
      ]
    );
  }

  const formatarData = (iso?: string | null) => {
    if (!iso) return 'Data indisponível';
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatarDataCurta = (iso?: string | null) => {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
    });
  };

  const formatarDuracao = (segundos: number) => {
    const min = Math.floor(segundos / 60);
    const seg = segundos % 60;
    return `${min}m ${String(seg).padStart(2, '0')}s`;
  };

  // Agrupa as séries por exercício no modal
  const seriesAgrupadas = seriesDetalhe.reduce<Record<string, SerieDetalhe[]>>(
    (acc, item) => {
      if (!acc[item.exercicio_nome]) acc[item.exercicio_nome] = [];
      acc[item.exercicio_nome].push(item);
      return acc;
    },
    {}
  );

  // Resumo dos últimos 7 dias
  const seteDiasAtras = new Date();
  seteDiasAtras.setDate(seteDiasAtras.getDate() - 7);

  const treinosSemana = treinos.filter((t) => {
    const dataRef = t.finalizado_em || t.data_inicio;
    return dataRef ? new Date(dataRef) >= seteDiasAtras : false;
  });

  const seriesSemana = treinosSemana.reduce(
    (acc, t) => acc + (t.series_concluidas || 0),
    0
  );

  const cardioMinSemana = cardios
    .filter((c) => {
      const dataRef = c.data_inicio || c.criado_em;
      return dataRef ? new Date(dataRef) >= seteDiasAtras : false;
    })
    .reduce((acc, c) => acc + (c.duracao_min || 0), 0);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Resumo dos últimos 7 dias */}
      <View
        style={[
          styles.summaryCard,
          { backgroundColor: colors.card, borderColor: colors.cardBorder },
        ]}
      >
        <Text style={[styles.summaryTitle, { color: colors.textMuted }]}>
          ÚLTIMOS 7 DIAS
        </Text>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, { color: colors.primary }]}>
              {treinosSemana.length}
            </Text>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
              Treinos
            </Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, { color: colors.text }]}>
              {seriesSemana}
            </Text>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
              Séries
            </Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, { color: colors.primary }]}>
              {cardioMinSemana}m
            </Text>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
              Cardio
            </Text>
          </View>
        </View>
      </View>

      {/* Card de Recordes Pessoais (PRs) */}
      {recordes.length > 0 && (
        <View
          style={[
            styles.prCard,
            { backgroundColor: colors.card, borderColor: colors.cardBorder },
          ]}
        >
          <TouchableOpacity
            style={styles.prHeader}
            onPress={() => setPrsAbertos((prev) => !prev)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="trophy-outline" size={18} color={colors.primary} />
              <Text style={[styles.prTitle, { color: colors.text }]}>
                Recordes Pessoais ({recordes.length})
              </Text>
            </View>
            <Ionicons
              name={prsAbertos ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textMuted}
            />
          </TouchableOpacity>

          {prsAbertos && (
            <View style={styles.prList}>
              {recordes.map((pr, idx) => (
                <View
                  key={pr.exercicio_nome}
                  style={[
                    styles.prRow,
                    idx > 0 && {
                      borderTopWidth: 1,
                      borderTopColor: colors.cardBorder,
                    },
                  ]}
                >
                  <Text
                    style={[styles.prExName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {pr.exercicio_nome}
                  </Text>
                  <Text style={[styles.prValue, { color: colors.primary }]}>
                    {pr.peso_kg} kg
                    {pr.repeticoes ? ` × ${pr.repeticoes}` : ''}
                    {pr.data ? `  (${formatarDataCurta(pr.data)})` : ''}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Seletor Treinos / Cardio */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[
            styles.filterBtn,
            {
              backgroundColor: filtro === 'treinos' ? colors.primary : colors.card,
              borderColor: filtro === 'treinos' ? colors.primary : colors.cardBorder,
            },
          ]}
          onPress={() => setFiltro('treinos')}
        >
          <Ionicons
            name="barbell-outline"
            size={16}
            color={filtro === 'treinos' ? colors.primaryText : colors.text}
          />
          <Text
            style={[
              styles.filterText,
              { color: filtro === 'treinos' ? colors.primaryText : colors.text },
            ]}
          >
            Treinos ({treinos.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterBtn,
            {
              backgroundColor: filtro === 'cardio' ? colors.primary : colors.card,
              borderColor: filtro === 'cardio' ? colors.primary : colors.cardBorder,
            },
          ]}
          onPress={() => setFiltro('cardio')}
        >
          <Ionicons
            name="flame-outline"
            size={16}
            color={filtro === 'cardio' ? colors.primaryText : colors.text}
          />
          <Text
            style={[
              styles.filterText,
              { color: filtro === 'cardio' ? colors.primaryText : colors.text },
            ]}
          >
            Cardio ({cardios.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              carregarHistorico();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {filtro === 'treinos' ? (
          treinos.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
              ]}
            >
              <Ionicons name="time-outline" size={36} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Nenhum treino registrado ainda
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Finalize um treino ativo para vê-lo aqui.
              </Text>
            </View>
          ) : (
            treinos.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                ]}
                onPress={() => abrirDetalhes(t)}
                onLongPress={() => confirmarExcluirTreino(t)}
                delayLongPress={400}
              >
                <View style={styles.cardHeader}>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>
                    {t.nome_modelo}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.textMuted}
                  />
                </View>
                <Text style={[styles.cardDate, { color: colors.textMuted }]}>
                  {formatarData(t.finalizado_em || t.data_inicio)}
                </Text>
                <View style={styles.statsRow}>
                  <Text style={[styles.statBadge, { color: colors.primary }]}>
                    ⏱ {formatarDuracao(t.duracao_seg || 0)}
                  </Text>
                  <Text style={[styles.statBadge, { color: colors.text }]}>
                    ✅ {t.series_concluidas}/{t.series_totais} séries
                  </Text>
                </View>
              </TouchableOpacity>
            ))
          )
        ) : cardios.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Ionicons name="walk-outline" size={36} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Nenhum cardio registrado ainda
            </Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              Salve uma sessão na aba Cardio para vê-la aqui.
            </Text>
          </View>
        ) : (
          cardios.map((c) => (
            <TouchableOpacity
              key={c.id}
              activeOpacity={0.8}
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
              ]}
              onLongPress={() => confirmarExcluirCardio(c)}
              delayLongPress={400}
            >
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {c.modalidade}
              </Text>
              <Text style={[styles.cardDate, { color: colors.textMuted }]}>
                {formatarData(c.data_inicio || c.criado_em)}
              </Text>
              <View style={styles.statsRow}>
                <Text style={[styles.statBadge, { color: colors.primary }]}>
                  ⏱ {c.duracao_min} min
                </Text>
                {c.distancia_km ? (
                  <Text style={[styles.statBadge, { color: colors.text }]}>
                    📏 {c.distancia_km} km
                  </Text>
                ) : null}
              </View>
              {c.observacao ? (
                <Text style={[styles.obsText, { color: colors.textMuted }]}>
                  {c.observacao}
                </Text>
              ) : null}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Modal de detalhes das séries do treino */}
      <Modal
        visible={!!sessaoSelecionada}
        transparent
        animationType="slide"
        onRequestClose={() => setSessaoSelecionada(null)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {sessaoSelecionada?.nome_modelo}
            </Text>
            <Text style={[styles.cardDate, { color: colors.textMuted }]}>
              {formatarData(
                sessaoSelecionada?.finalizado_em || sessaoSelecionada?.data_inicio
              )}
            </Text>

            {loadingSeries ? (
              <ActivityIndicator
                size="large"
                color={colors.primary}
                style={{ marginVertical: 24 }}
              />
            ) : Object.keys(seriesAgrupadas).length === 0 ? (
              <Text style={[styles.emptySub, { color: colors.textMuted, marginVertical: 16 }]}>
                Nenhuma série detalhada encontrada para esta sessão.
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 340, marginTop: 8 }}>
                {Object.entries(seriesAgrupadas).map(([exNome, series]) => (
                  <View
                    key={exNome}
                    style={[
                      styles.exGroup,
                      { borderBottomColor: colors.cardBorder },
                    ]}
                  >
                    <Text style={[styles.exGroupTitle, { color: colors.text }]}>
                      {exNome}
                    </Text>
                    {series.map((s) => (
                      <Text
                        key={s.id}
                        style={[
                          styles.serieLine,
                          { color: s.concluida ? colors.text : colors.textMuted },
                        ]}
                      >
                        {s.concluida ? '✅' : '▫️'} Série {s.numero_serie}:{' '}
                        {s.peso_kg !== null ? `${s.peso_kg} kg` : '—'} ×{' '}
                        {s.repeticoes || '—'} reps
                      </Text>
                    ))}
                  </View>
                ))}
              </ScrollView>
            )}

            <TouchableOpacity
              style={[styles.closeBtn, { borderColor: colors.cardBorder }]}
              onPress={() => setSessaoSelecionada(null)}
            >
              <Text style={{ color: colors.text, fontWeight: '600' }}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  summaryCard: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  summaryTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  summaryLabel: {
    fontSize: 12,
    marginTop: 2,
  },
  prCard: {
    marginHorizontal: 20,
    marginTop: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  prHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  prTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  prList: {
    marginTop: 8,
  },
  prRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 10,
  },
  prExName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  prValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 6,
  },
  filterBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  filterText: { fontSize: 13, fontWeight: '700' },
  scrollContent: { padding: 20, gap: 12 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  cardDate: { fontSize: 12 },
  statsRow: { flexDirection: 'row', gap: 14, marginTop: 4 },
  statBadge: { fontSize: 13, fontWeight: '700' },
  obsText: { fontSize: 13, marginTop: 4, fontStyle: 'italic' },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
  emptySub: { fontSize: 13, textAlign: 'center' },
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
    gap: 8,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  exGroup: { paddingVertical: 10, borderBottomWidth: 1, gap: 4 },
  exGroupTitle: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  serieLine: { fontSize: 13 },
  closeBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
});