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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useTheme } from '../theme/ThemeContext';

interface RotinaExercicio {
  id: string;
  ordem: number;
  series_aquecimento: number;
  carga_aquecimento_kg: number;
  series_validas: number;
  reps_alvo: string;
  carga_atual_kg: number;
  descanso_seg: number;
  exercicios_catalogo: {
    id: string;
    nome: string;
    grupo_muscular: string | null;
  } | null;
}

interface Props {
  visible: boolean;
  rotinaId: string | null;
  nomeModelo: string;
  onClose: () => void;
  onUpdated: () => void;
}

export default function RotinaDetalhesModal({
  visible,
  rotinaId,
  nomeModelo,
  onClose,
  onUpdated,
}: Props) {
  const { colors } = useTheme();
  const [exercicios, setExercicios] = useState<RotinaExercicio[]>([]);
  const [loading, setLoading] = useState(false);

  // Formulário para adicionar exercício
  const [addOpen, setAddOpen] = useState(false);
  const [nomeExercicio, setNomeExercicio] = useState('');
  const [grupoMuscular, setGrupoMuscular] = useState('');
  const [seriesAquecimento, setSeriesAquecimento] = useState('0');
  const [cargaAquecimento, setCargaAquecimento] = useState('0');
  const [seriesValidas, setSeriesValidas] = useState('3');
  const [repsAlvo, setRepsAlvo] = useState('8-12');
  const [cargaAtual, setCargaAtual] = useState('0');
  const [descansoSeg, setDescansoSeg] = useState('90');
  const [saving, setSaving] = useState(false);

  const carregarExercicios = useCallback(async () => {
    if (!rotinaId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('rotina_exercicios')
      .select(`
        id,
        ordem,
        series_aquecimento,
        carga_aquecimento_kg,
        series_validas,
        reps_alvo,
        carga_atual_kg,
        descanso_seg,
        exercicios_catalogo (
          id,
          nome,
          grupo_muscular
        )
      `)
      .eq('rotina_id', rotinaId)
      .order('ordem', { ascending: true });

    if (error) {
      Alert.alert('Erro ao carregar exercícios', error.message);
    } else {
      setExercicios((data as unknown as RotinaExercicio[]) || []);
    }
    setLoading(false);
  }, [rotinaId]);

  useEffect(() => {
    if (visible && rotinaId) {
      carregarExercicios();
    }
  }, [visible, rotinaId, carregarExercicios]);

  async function handleAdicionarExercicio() {
    if (!rotinaId) return;
    if (!nomeExercicio.trim()) {
      Alert.alert('Atenção', 'Digite o nome do exercício.');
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

    // 1. Verifica se o exercício já existe no catálogo do usuário
    const { data: existentes } = await supabase
      .from('exercicios_catalogo')
      .select('id')
      .eq('usuario_id', user.id)
      .ilike('nome', nomeExercicio.trim())
      .limit(1);

    let exercicioId: string;

    if (existentes && existentes.length > 0) {
      exercicioId = existentes[0].id;
    } else {
      // Cria no catálogo se não existir
      const { data: novoCat, error: errCat } = await supabase
        .from('exercicios_catalogo')
        .insert({
          usuario_id: user.id,
          nome: nomeExercicio.trim(),
          grupo_muscular: grupoMuscular.trim() || null,
        })
        .select('id')
        .single();

      if (errCat || !novoCat) {
        setSaving(false);
        Alert.alert('Erro ao criar exercício no catálogo', errCat?.message || '');
        return;
      }
      exercicioId = novoCat.id;
    }

    // 2. Vincula na rotina_exercicios
    const novaOrdem = exercicios.length + 1;
    const { error: errVinc } = await supabase.from('rotina_exercicios').insert({
      rotina_id: rotinaId,
      exercicio_id: exercicioId,
      ordem: novaOrdem,
      series_aquecimento: parseInt(seriesAquecimento, 10) || 0,
      carga_aquecimento_kg: parseFloat(cargaAquecimento.replace(',', '.')) || 0,
      series_validas: parseInt(seriesValidas, 10) || 3,
      reps_alvo: repsAlvo.trim() || '8-12',
      carga_atual_kg: parseFloat(cargaAtual.replace(',', '.')) || 0,
      descanso_seg: parseInt(descansoSeg, 10) || 90,
    });

    setSaving(false);

    if (errVinc) {
      Alert.alert('Erro ao adicionar na rotina', errVinc.message);
    } else {
      setNomeExercicio('');
      setGrupoMuscular('');
      setSeriesAquecimento('0');
      setCargaAquecimento('0');
      setSeriesValidas('3');
      setRepsAlvo('8-12');
      setCargaAtual('0');
      setDescansoSeg('90');
      setAddOpen(false);
      carregarExercicios();
      onUpdated();
    }
  }

  async function handleRemoverExercicio(id: string, nome: string) {
    Alert.alert('Remover exercício', `Remover "${nome}" desta rotina?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase
            .from('rotina_exercicios')
            .delete()
            .eq('id', id);
          if (error) {
            Alert.alert('Erro ao remover', error.message);
          } else {
            carregarExercicios();
            onUpdated();
          }
        },
      },
    ]);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Cabeçalho */}
        <View style={[styles.header, { borderBottomColor: colors.cardBorder }]}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text
            style={[styles.headerTitle, { color: colors.text }]}
            numberOfLines={1}
          >
            {nomeModelo}
          </Text>
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
            onPress={() => setAddOpen(!addOpen)}
          >
            <Ionicons
              name={addOpen ? 'close' : 'add'}
              size={20}
              color={colors.primaryText}
            />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Formulário rápido de adicionar */}
          {addOpen && (
            <View
              style={[
                styles.formCard,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
              ]}
            >
              <Text style={[styles.formTitle, { color: colors.text }]}>
                Adicionar Exercício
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
                placeholder="Nome (ex: Supino Reto com Barra)"
                placeholderTextColor={colors.textMuted}
                value={nomeExercicio}
                onChangeText={setNomeExercicio}
              />

              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.inputBg,
                    color: colors.text,
                    borderColor: colors.cardBorder,
                  },
                ]}
                placeholder="Grupo muscular opcional (ex: Peito)"
                placeholderTextColor={colors.textMuted}
                value={grupoMuscular}
                onChangeText={setGrupoMuscular}
              />

              <View style={styles.row}>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    Séries válidas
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
                    value={seriesValidas}
                    onChangeText={setSeriesValidas}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    Reps alvo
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
                    placeholder="8-12"
                    placeholderTextColor={colors.textMuted}
                    value={repsAlvo}
                    onChangeText={setRepsAlvo}
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    Carga atual (kg)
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
                    value={cargaAtual}
                    onChangeText={setCargaAtual}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    Descanso (seg)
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
                    value={descansoSeg}
                    onChangeText={setDescansoSeg}
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    Aquec. (séries)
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
                    value={seriesAquecimento}
                    onChangeText={setSeriesAquecimento}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    Aquec. (kg)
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
                    value={cargaAquecimento}
                    onChangeText={setCargaAquecimento}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: colors.primary }]}
                onPress={handleAdicionarExercicio}
                disabled={saving}
              >
                <Text style={{ color: colors.primaryText, fontWeight: '700' }}>
                  {saving ? 'Salvando...' : 'Salvar Exercício'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {loading ? (
            <ActivityIndicator
              size="large"
              color={colors.primary}
              style={{ marginTop: 40 }}
            />
          ) : exercicios.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
              ]}
            >
              <Ionicons name="barbell-outline" size={34} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Nenhum exercício nesta rotina
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Toque no botão + acima para adicionar o primeiro.
              </Text>
            </View>
          ) : (
            exercicios.map((ex, idx) => {
              const nome = ex.exercicios_catalogo?.nome || 'Exercício';
              const grupo = ex.exercicios_catalogo?.grupo_muscular;
              return (
                <View
                  key={ex.id}
                  style={[
                    styles.exCard,
                    { backgroundColor: colors.card, borderColor: colors.cardBorder },
                  ]}
                >
                  <View style={styles.exHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.exName, { color: colors.text }]}>
                        {idx + 1}. {nome}
                      </Text>
                      {grupo && (
                        <Text style={[styles.exGroup, { color: colors.primary }]}>
                          {grupo}
                        </Text>
                      )}
                    </View>
                    <TouchableOpacity
                      onPress={() => handleRemoverExercicio(ex.id, nome)}
                      style={{ padding: 6 }}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>

                  <Text style={[styles.exMeta, { color: colors.textMuted }]}>
                    {ex.series_validas} séries × {ex.reps_alvo} reps •{' '}
                    <Text style={{ color: colors.text, fontWeight: '700' }}>
                      {ex.carga_atual_kg} kg
                    </Text>{' '}
                    • {ex.descanso_seg}s descanso
                  </Text>

                  {ex.series_aquecimento > 0 && (
                    <Text style={[styles.exWarmup, { color: colors.textMuted }]}>
                      Aquecimento: {ex.series_aquecimento} série(s) com{' '}
                      {ex.carga_aquecimento_kg} kg
                    </Text>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 12,
  },
  iconBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '700' },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: 20, gap: 12 },
  formCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  formTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  row: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 4 },
  label: { fontSize: 12, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 14 },
  saveBtn: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptySub: { fontSize: 13, textAlign: 'center' },
  exCard: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 6 },
  exHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  exName: { fontSize: 16, fontWeight: '700' },
  exGroup: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  exMeta: { fontSize: 13 },
  exWarmup: { fontSize: 12, fontStyle: 'italic' },
});