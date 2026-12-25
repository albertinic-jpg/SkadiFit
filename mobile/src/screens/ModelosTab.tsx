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
import RotinaDetalhesModal from './RotinaDetalhesModal';
import TreinoAtivoModal from './TreinoAtivoModal';

interface Rotina {
  id: string;
  nome_modelo: string;
  descricao: string | null;
  criado_em: string;
  rotina_exercicios?: { id: string }[];
}

export default function ModelosTab() {
  const { colors } = useTheme();
  const [rotinas, setRotinas] = useState<Rotina[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Estado do Modal "+ Novo"
  const [modalVisible, setModalVisible] = useState(false);
  const [nomeModelo, setNomeModelo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [saving, setSaving] = useState(false);

  // Estado do Modal de exercícios da rotina
  const [rotinaSelecionada, setRotinaSelecionada] = useState<Rotina | null>(null);

  // Estado do Modal de Treino Ativo
  const [treinoAtivo, setTreinoAtivo] = useState<Rotina | null>(null);

  const carregarRotinas = useCallback(async () => {
    const { data, error } = await supabase
      .from('treinos_rotinas')
      .select(`
        id,
        nome_modelo,
        descricao,
        criado_em,
        rotina_exercicios ( id )
      `)
      .order('criado_em', { ascending: true });

    if (error) {
      Alert.alert('Erro ao carregar modelos', error.message);
    } else {
      setRotinas(data || []);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    carregarRotinas();
  }, [carregarRotinas]);

  async function handleCriarModelo() {
    if (!nomeModelo.trim()) {
      Alert.alert('Atenção', 'Digite um nome para o modelo de treino.');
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

    const { error } = await supabase.from('treinos_rotinas').insert({
      usuario_id: user.id,
      nome_modelo: nomeModelo.trim(),
      descricao: descricao.trim() || null,
    });

    setSaving(false);

    if (error) {
      Alert.alert('Erro ao criar modelo', error.message);
    } else {
      setNomeModelo('');
      setDescricao('');
      setModalVisible(false);
      carregarRotinas();
    }
  }

  async function handleExcluirModelo(id: string, nome: string) {
    Alert.alert(
      'Excluir modelo',
      `Tem certeza que deseja excluir "${nome}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase
              .from('treinos_rotinas')
              .delete()
              .eq('id', id);
            if (error) {
              Alert.alert('Erro ao excluir', error.message);
            } else {
              carregarRotinas();
            }
          },
        },
      ]
    );
  }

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
              carregarRotinas();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Modelos de Treino
          </Text>
          <TouchableOpacity
            style={[styles.smallButton, { backgroundColor: colors.primary }]}
            onPress={() => setModalVisible(true)}
          >
            <Text style={[styles.smallButtonText, { color: colors.primaryText }]}>
              + Novo
            </Text>
          </TouchableOpacity>
        </View>

        {rotinas.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Ionicons name="barbell-outline" size={36} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Nenhum modelo criado ainda
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
              Toque em "+ Novo" para criar seu primeiro treino (ex: Treino A - Peito).
            </Text>
          </View>
        ) : (
          rotinas.map((m) => {
            const qtdExercicios = m.rotina_exercicios?.length || 0;
            return (
              <View
                key={m.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                ]}
              >
                <View style={styles.cardHeaderRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>
                      {m.nome_modelo}
                    </Text>
                    <Text
                      style={[
                        styles.cardSubtitle,
                        { color: colors.textMuted, marginTop: 4 },
                      ]}
                    >
                      {m.descricao ? `${m.descricao} • ` : ''}
                      {qtdExercicios} {qtdExercicios === 1 ? 'exercício' : 'exercícios'}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={() => handleExcluirModelo(m.id, m.nome_modelo)}
                    style={{ padding: 6 }}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                <View style={styles.cardButtonsRow}>
                  <TouchableOpacity
                    style={[styles.inlineButton, { backgroundColor: colors.primary }]}
                    onPress={() => setTreinoAtivo(m)}
                  >
                    <Ionicons name="play" size={14} color={colors.primaryText} />
                    <Text
                      style={[styles.inlineButtonText, { color: colors.primaryText }]}
                    >
                      Iniciar
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.inlineButton,
                      {
                        backgroundColor: colors.inputBg,
                        borderColor: colors.cardBorder,
                        borderWidth: 1,
                      },
                    ]}
                    onPress={() => setRotinaSelecionada(m)}
                  >
                    <Ionicons name="list" size={14} color={colors.text} />
                    <Text style={[styles.inlineButtonText, { color: colors.text }]}>
                      Exercícios
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Modal para criar novo modelo */}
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
              Novo Modelo de Treino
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
              placeholder="Nome (ex: A - Peito, Ombros e Tríceps)"
              placeholderTextColor={colors.textMuted}
              value={nomeModelo}
              onChangeText={setNomeModelo}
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
              placeholder="Descrição opcional (ex: Foco em empurrar)"
              placeholderTextColor={colors.textMuted}
              value={descricao}
              onChangeText={setDescricao}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtnOutline, { borderColor: colors.cardBorder }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtnPrimary, { backgroundColor: colors.primary }]}
                onPress={handleCriarModelo}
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

      {/* Modal de exercícios da rotina */}
      <RotinaDetalhesModal
        visible={!!rotinaSelecionada}
        rotinaId={rotinaSelecionada?.id || null}
        nomeModelo={rotinaSelecionada?.nome_modelo || ''}
        onClose={() => setRotinaSelecionada(null)}
        onUpdated={carregarRotinas}
      />

      {/* Modal de Treino Ativo */}
      <TreinoAtivoModal
        visible={!!treinoAtivo}
        rotinaId={treinoAtivo?.id || null}
        nomeModelo={treinoAtivo?.nome_modelo || ''}
        onClose={() => setTreinoAtivo(null)}
      />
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
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 18, fontWeight: '700' },
  cardSubtitle: { fontSize: 13 },
  cardButtonsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  inlineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  inlineButtonText: { fontSize: 13, fontWeight: '700' },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  emptySubtitle: { fontSize: 13, textAlign: 'center' },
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
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
  },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 6 },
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