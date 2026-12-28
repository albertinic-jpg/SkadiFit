import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Vibration,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';
import { useTheme } from '../theme/ThemeContext';

interface Props {
  visible: boolean;
  rotinaId: string | null;
  nomeModelo: string;
  onClose: () => void;
}

interface SerieItem {
  numero: number;
  peso: string;
  reps: string;
  concluida: boolean;
}

interface ExercicioAtivo {
  id: string;
  nome: string;
  series: SerieItem[];
}

export default function TreinoAtivoModal({
  visible,
  rotinaId,
  nomeModelo,
  onClose,
}: Props) {
  const { colors } = useTheme();
  const [exercicios, setExercicios] = useState<ExercicioAtivo[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Descanso padrão do perfil (em segundos)
  const [descansoPadrao, setDescansoPadrao] = useState(90);

  // Cronômetro de descanso (em segundos)
  const [descansoRestante, setDescansoRestante] = useState(0);
  const [timerAtivo, setTimerAtivo] = useState(false);

  // Cronômetro total da sessão
  const [segundosTreino, setSegundosTreino] = useState(0);

  useEffect(() => {
    if (!visible || !rotinaId) return;

    setSegundosTreino(0);
    setDescansoRestante(0);
    setTimerAtivo(false);

    async function carregarExercicios() {
      setLoading(true);

      // Busca o descanso padrão configurado pelo usuário
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: pData } = await supabase
          .from('perfil_saude')
          .select('descanso_padrao_seg')
          .eq('usuario_id', user.id)
          .maybeSingle();

        if (pData?.descanso_padrao_seg) {
          setDescansoPadrao(pData.descanso_padrao_seg);
        }
      }

      const { data, error } = await supabase
        .from('rotina_exercicios')
        .select(`
          id,
          series_alvo,
          repeticoes_alvo,
          exercicios_catalogo ( nome )
        `)
        .eq('rotina_id', rotinaId)
        .order('ordem', { ascending: true });

      if (error) {
        setLoading(false);
        Alert.alert('Erro ao carregar exercícios', error.message);
        return;
      }

      const nomesExercicios = (data || [])
        .map((item: any) => item.exercicios_catalogo?.nome)
        .filter(Boolean);

      // Busca o histórico mais recente dessas séries para sugerir carga/reps
      let ultimasSeriesMap: Record<string, { peso: string; reps: string }> = {};
      if (nomesExercicios.length > 0) {
        const { data: histData } = await supabase
          .from('treino_sessao_series')
          .select('exercicio_nome, numero_serie, peso_kg, repeticoes')
          .in('exercicio_nome', nomesExercicios)
          .order('id', { ascending: false })
          .limit(200);

        (histData || []).forEach((h: any) => {
          const chave = `${h.exercicio_nome}_${h.numero_serie}`;
          if (!ultimasSeriesMap[chave]) {
            ultimasSeriesMap[chave] = {
              peso: h.peso_kg !== null && h.peso_kg !== undefined ? String(h.peso_kg) : '',
              reps: h.repeticoes ? String(h.repeticoes) : '',
            };
          }
        });
      }

      const formatados: ExercicioAtivo[] = (data || []).map((item: any) => {
        const qtdSeries = item.series_alvo || 3;
        const repsAlvo = item.repeticoes_alvo ? String(item.repeticoes_alvo) : '10';
        const nomeEx = item.exercicios_catalogo?.nome || 'Exercício';

        const series: SerieItem[] = Array.from({ length: qtdSeries }, (_, i) => {
          const num = i + 1;
          const sugestao = ultimasSeriesMap[`${nomeEx}_${num}`];
          return {
            numero: num,
            peso: sugestao?.peso || '',
            reps: sugestao?.reps || repsAlvo,
            concluida: false,
          };
        });

        return {
          id: item.id,
          nome: nomeEx,
          series,
        };
      });

      setExercicios(formatados);
      setLoading(false);
    }

    carregarExercicios();
  }, [visible, rotinaId]);

  // Contador do tempo total do treino
  useEffect(() => {
    if (!visible) return;
    const interval = setInterval(() => {
      setSegundosTreino((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [visible]);

  // Contador do descanso com feedback háptico, vibração e alerta ao zerar
  useEffect(() => {
    if (!timerAtivo) return;

    if (descansoRestante <= 0) {
      setTimerAtivo(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Vibration.vibrate([0, 400, 200, 400]);
      Alert.alert('Descanso finalizado!', 'Hora da próxima série.');
      return;
    }

    const interval = setInterval(() => {
      setDescansoRestante((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerAtivo, descansoRestante]);

  const formatarTempo = (totalSegundos: number) => {
    const min = Math.floor(totalSegundos / 60);
    const seg = totalSegundos % 60;
    return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
  };

  function toggleSerie(exId: string, numeroSerie: number) {
    let marcouComoConcluida = false;

    setExercicios((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        return {
          ...ex,
          series: ex.series.map((s) => {
            if (s.numero !== numeroSerie) return s;
            const novoStatus = !s.concluida;
            if (novoStatus) marcouComoConcluida = true;
            return { ...s, concluida: novoStatus };
          }),
        };
      })
    );

    if (marcouComoConcluida) {
      iniciarDescanso(descansoPadrao);
    }
  }

  function atualizarCampo(
    exId: string,
    numeroSerie: number,
    campo: 'peso' | 'reps',
    valor: string
  ) {
    setExercicios((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        return {
          ...ex,
          series: ex.series.map((s) =>
            s.numero === numeroSerie ? { ...s, [campo]: valor } : s
          ),
        };
      })
    );
  }

  function iniciarDescanso(segundos: number) {
    setDescansoRestante(segundos);
    setTimerAtivo(true);
  }

  async function salvarEFinalizar(concluidas: number, totalSeries: number) {
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSaving(false);
      Alert.alert('Erro', 'Usuário não autenticado.');
      return;
    }

    const { data: sessao, error: sessaoErr } = await supabase
      .from('treino_sessoes')
      .insert({
        usuario_id: user.id,
        rotina_id: rotinaId,
        nome_modelo: nomeModelo || 'Treino Ativo',
        duracao_seg: segundosTreino,
        series_concluidas: concluidas,
        series_totais: totalSeries,
      })
      .select('id')
      .single();

    if (sessaoErr || !sessao) {
      setSaving(false);
      Alert.alert(
        'Erro ao salvar treino',
        sessaoErr?.message || 'Não foi possível registrar a sessão.'
      );
      return;
    }

    const seriesPayload = exercicios.flatMap((ex) =>
      ex.series.map((s) => ({
        sessao_id: sessao.id,
        exercicio_nome: ex.nome,
        numero_serie: s.numero,
        peso_kg: s.peso ? Number(s.peso.replace(',', '.')) : null,
        repeticoes: s.reps || null,
        concluida: s.concluida,
      }))
    );

    if (seriesPayload.length > 0) {
      const { error: seriesErr } = await supabase
        .from('treino_sessao_series')
        .insert(seriesPayload);

      if (seriesErr) {
        setSaving(false);
        Alert.alert(
          'Aviso',
          `Sessão salva, mas houve erro nas séries: ${seriesErr.message}`
        );
        return;
      }
    }

    setSaving(false);
    setTimerAtivo(false);
    Alert.alert('Treino salvo!', 'Sua sessão foi registrada no histórico.');
    onClose();
  }

  function finalizarTreino() {
    const totalSeries = exercicios.reduce((acc, ex) => acc + ex.series.length, 0);
    const concluidas = exercicios.reduce(
      (acc, ex) => acc + ex.series.filter((s) => s.concluida).length,
      0
    );

    Alert.alert(
      'Finalizar Treino?',
      `Você concluiu ${concluidas} de ${totalSeries} séries em ${formatarTempo(segundosTreino)}.`,
      [
        { text: 'Continuar', style: 'cancel' },
        {
          text: 'Descartar',
          style: 'destructive',
          onPress: () => {
            setTimerAtivo(false);
            onClose();
          },
        },
        {
          text: 'Salvar e Finalizar',
          onPress: () => salvarEFinalizar(concluidas, totalSeries),
        },
      ]
    );
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={finalizarTreino}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Cabeçalho */}
        <View
          style={[
            styles.header,
            { backgroundColor: colors.card, borderBottomColor: colors.cardBorder },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {nomeModelo || 'Treino Ativo'}
            </Text>
            <Text style={[styles.timerLabel, { color: colors.primary }]}>
              ⏱ {formatarTempo(segundosTreino)}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.finishBtn,
              { backgroundColor: colors.primary, opacity: saving ? 0.6 : 1 },
            ]}
            disabled={saving}
            onPress={finalizarTreino}
          >
            <Text style={[styles.finishBtnText, { color: colors.primaryText }]}>
              {saving ? 'Salvando...' : 'Finalizar'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Barra de Descanso */}
        <View
          style={[
            styles.restBar,
            { backgroundColor: colors.card, borderBottomColor: colors.cardBorder },
          ]}
        >
          <Text style={[styles.restLabel, { color: colors.textMuted }]}>
            {timerAtivo
              ? `Descanso: ${formatarTempo(descansoRestante)}`
              : 'Descanso:'}
          </Text>
          <View style={styles.restButtons}>
            {[60, 90, 120, 150].map((seg) => {
              const isPadrao = descansoPadrao === seg && !timerAtivo;
              return (
                <TouchableOpacity
                  key={seg}
                  style={[
                    styles.restChip,
                    {
                      backgroundColor: isPadrao
                        ? colors.primary
                        : colors.inputBg,
                    },
                  ]}
                  onPress={() => iniciarDescanso(seg)}
                >
                  <Text
                    style={[
                      styles.restChipText,
                      {
                        color: isPadrao ? colors.primaryText : colors.text,
                      },
                    ]}
                  >
                    {seg}s
                  </Text>
                </TouchableOpacity>
              );
            })}
            {timerAtivo && (
              <TouchableOpacity
                style={[styles.restChip, { backgroundColor: colors.primary }]}
                onPress={() => {
                  setTimerAtivo(false);
                  setDescansoRestante(0);
                }}
              >
                <Text style={[styles.restChipText, { color: colors.primaryText }]}>
                  Zerar
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Lista de Exercícios */}
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : exercicios.length === 0 ? (
          <View style={styles.center}>
            <Ionicons name="barbell-outline" size={40} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted, marginTop: 10 }}>
              Nenhum exercício cadastrado neste modelo ainda.
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {exercicios.map((ex) => (
              <View
                key={ex.id}
                style={[
                  styles.exerciseCard,
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                ]}
              >
                <Text style={[styles.exerciseTitle, { color: colors.text }]}>
                  {ex.nome}
                </Text>

                <View style={styles.seriesHeader}>
                  <Text style={[styles.colHeader, { color: colors.textMuted, width: 36 }]}>
                    Série
                  </Text>
                  <Text style={[styles.colHeader, { color: colors.textMuted, flex: 1 }]}>
                    Peso (kg)
                  </Text>
                  <Text style={[styles.colHeader, { color: colors.textMuted, flex: 1 }]}>
                    Reps
                  </Text>
                  <Text
                    style={[
                      styles.colHeader,
                      { color: colors.textMuted, width: 40, textAlign: 'center' },
                    ]}
                  >
                    OK
                  </Text>
                </View>

                {ex.series.map((s) => (
                  <View
                    key={s.numero}
                    style={[styles.serieRow, s.concluida && { opacity: 0.6 }]}
                  >
                    <Text style={[styles.serieNum, { color: colors.text, width: 36 }]}>
                      {s.numero}
                    </Text>

                    <TextInput
                      style={[
                        styles.serieInput,
                        {
                          backgroundColor: colors.inputBg,
                          color: colors.text,
                          borderColor: colors.cardBorder,
                        },
                      ]}
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                      value={s.peso}
                      onChangeText={(val) =>
                        atualizarCampo(ex.id, s.numero, 'peso', val)
                      }
                    />

                    <TextInput
                      style={[
                        styles.serieInput,
                        {
                          backgroundColor: colors.inputBg,
                          color: colors.text,
                          borderColor: colors.cardBorder,
                        },
                      ]}
                      placeholder="10"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="numeric"
                      value={s.reps}
                      onChangeText={(val) =>
                        atualizarCampo(ex.id, s.numero, 'reps', val)
                      }
                    />

                    <TouchableOpacity
                      style={[
                        styles.checkBtn,
                        {
                          backgroundColor: s.concluida
                            ? colors.primary
                            : colors.inputBg,
                          borderColor: s.concluida
                            ? colors.primary
                            : colors.cardBorder,
                        },
                      ]}
                      onPress={() => toggleSerie(ex.id, s.numero)}
                    >
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={s.concluida ? colors.primaryText : colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 52,
    paddingBottom: 14,
    borderBottomWidth: 1,
    gap: 12,
  },
  title: { fontSize: 18, fontWeight: '700' },
  timerLabel: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  finishBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  finishBtnText: { fontSize: 14, fontWeight: '700' },
  restBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  restLabel: { fontSize: 13, fontWeight: '600' },
  restButtons: { flexDirection: 'row', gap: 6 },
  restChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  restChipText: { fontSize: 12, fontWeight: '700' },
  scrollContent: { padding: 16, gap: 14 },
  exerciseCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  exerciseTitle: { fontSize: 16, fontWeight: '700' },
  seriesHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  colHeader: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  serieRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  serieNum: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  serieInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 14,
    textAlign: 'center',
  },
  checkBtn: {
    width: 40,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});