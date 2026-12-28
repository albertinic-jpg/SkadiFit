import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useTheme } from '../theme/ThemeContext';

interface ConfiguracoesModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function ConfiguracoesModal({
  visible,
  onClose,
}: ConfiguracoesModalProps) {
  const { colors, mode, toggleTheme } = useTheme();
  const isDark = mode === 'dark';

  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [savingNome, setSavingNome] = useState(false);

  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [savingSenha, setSavingSenha] = useState(false);

  const [descansoPadrao, setDescansoPadrao] = useState(90);

  const carregarConfig = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      setEmail(user.email || '');
      setNome(user.user_metadata?.nome || user.user_metadata?.full_name || '');

      const { data: pData } = await supabase
        .from('perfil_saude')
        .select('descanso_padrao_seg')
        .eq('usuario_id', user.id)
        .maybeSingle();

      if (pData?.descanso_padrao_seg) {
        setDescansoPadrao(pData.descanso_padrao_seg);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (visible) {
      carregarConfig();
    }
  }, [visible, carregarConfig]);

  async function handleSalvarNome() {
    if (!nome.trim()) {
      Alert.alert('Atenção', 'Digite um nome válido.');
      return;
    }

    setSavingNome(true);
    const { error } = await supabase.auth.updateUser({
      data: { nome: nome.trim(), full_name: nome.trim() },
    });
    setSavingNome(false);

    if (error) {
      Alert.alert('Erro ao atualizar nome', error.message);
    } else {
      Alert.alert('Sucesso', 'Seu nome foi atualizado!');
    }
  }

  async function handleTrocarSenha() {
    if (novaSenha.length < 6) {
      Alert.alert('Atenção', 'A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (novaSenha !== confirmarSenha) {
      Alert.alert('Atenção', 'As senhas não coincidem.');
      return;
    }

    setSavingSenha(true);
    const { error } = await supabase.auth.updateUser({
      password: novaSenha,
    });
    setSavingSenha(false);

    if (error) {
      Alert.alert('Erro ao trocar senha', error.message);
    } else {
      setNovaSenha('');
      setConfirmarSenha('');
      Alert.alert('Sucesso', 'Senha alterada com sucesso!');
    }
  }

  async function handleSelecionarDescanso(segundos: number) {
    setDescansoPadrao(segundos);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from('perfil_saude').upsert({
      usuario_id: user.id,
      descanso_padrao_seg: segundos,
      atualizado_em: new Date().toISOString(),
    });

    if (error) {
      Alert.alert('Erro ao salvar descanso padrão', error.message);
    }
  }

  function confirmarLogout() {
    Alert.alert('Sair da conta?', 'Você precisará fazer login novamente.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          onClose();
          await supabase.auth.signOut();
        },
      },
    ]);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.content,
            { backgroundColor: colors.card, borderColor: colors.cardBorder },
          ]}
        >
          {/* Topo */}
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>
              Configurações
            </Text>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator
              size="large"
              color={colors.primary}
              style={{ marginVertical: 40 }}
            />
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 16, paddingBottom: 12 }}
            >
              {/* Conta / Nome */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
                  CONTA
                </Text>
                {email ? (
                  <Text style={[styles.emailText, { color: colors.textMuted }]}>
                    {email}
                  </Text>
                ) : null}

                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.inputBg,
                      color: colors.text,
                      borderColor: colors.cardBorder,
                    },
                  ]}
                  placeholder="Seu nome"
                  placeholderTextColor={colors.textMuted}
                  value={nome}
                  onChangeText={setNome}
                />
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                  onPress={handleSalvarNome}
                  disabled={savingNome}
                >
                  <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                    {savingNome ? 'Salvando...' : 'Salvar Nome'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Segurança / Trocar Senha */}
              <View
                style={[
                  styles.section,
                  styles.dividerTop,
                  { borderTopColor: colors.cardBorder },
                ]}
              >
                <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
                  TROCAR SENHA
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
                  placeholder="Nova senha (mín. 6 caracteres)"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry
                  value={novaSenha}
                  onChangeText={setNovaSenha}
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
                  placeholder="Confirmar nova senha"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry
                  value={confirmarSenha}
                  onChangeText={setConfirmarSenha}
                />
                <TouchableOpacity
                  style={[
                    styles.outlineBtn,
                    { borderColor: colors.cardBorder, backgroundColor: colors.inputBg },
                  ]}
                  onPress={handleTrocarSenha}
                  disabled={savingSenha}
                >
                  <Text style={[styles.outlineBtnText, { color: colors.text }]}>
                    {savingSenha ? 'Alterando...' : 'Atualizar Senha'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Preferências */}
              <View
                style={[
                  styles.section,
                  styles.dividerTop,
                  { borderTopColor: colors.cardBorder },
                ]}
              >
                <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
                  PREFERÊNCIAS
                </Text>

                {/* Tema */}
                <TouchableOpacity
                  style={[
                    styles.prefRow,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.cardBorder,
                    },
                  ]}
                  onPress={toggleTheme}
                >
                  <View style={styles.rowLeft}>
                    <Ionicons
                      name={isDark ? 'sunny-outline' : 'moon-outline'}
                      size={20}
                      color={colors.primary}
                    />
                    <Text style={[styles.rowText, { color: colors.text }]}>
                      Tema: {isDark ? 'Escuro' : 'Claro'}
                    </Text>
                  </View>
                  <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>
                    Trocar
                  </Text>
                </TouchableOpacity>

                {/* Descanso padrão */}
                <View style={{ gap: 8, marginTop: 4 }}>
                  <View style={styles.rowLeft}>
                    <Ionicons name="timer-outline" size={18} color={colors.primary} />
                    <Text style={[styles.rowText, { color: colors.text }]}>
                      Descanso padrão: {descansoPadrao}s
                    </Text>
                  </View>
                  <View style={styles.chipsRow}>
                    {[60, 90, 120, 150].map((seg) => {
                      const ativo = descansoPadrao === seg;
                      return (
                        <TouchableOpacity
                          key={seg}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: ativo
                                ? colors.primary
                                : colors.inputBg,
                              borderColor: ativo
                                ? colors.primary
                                : colors.cardBorder,
                            },
                          ]}
                          onPress={() => handleSelecionarDescanso(seg)}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: ativo ? colors.primaryText : colors.text },
                            ]}
                          >
                            {seg}s
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>

              {/* Logout */}
              <View
                style={[
                  styles.dividerTop,
                  { borderTopColor: colors.cardBorder, paddingTop: 14 },
                ]}
              >
                <TouchableOpacity
                  style={styles.logoutBtn}
                  onPress={confirmarLogout}
                >
                  <Ionicons name="log-out-outline" size={20} color="#ef4444" />
                  <Text style={styles.logoutText}>Sair da conta</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  content: {
    maxHeight: '88%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 20, fontWeight: '800' },
  section: { gap: 10 },
  dividerTop: { borderTopWidth: 1, paddingTop: 14 },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  emailText: { fontSize: 13, marginTop: -4 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
    fontSize: 15,
  },
  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700' },
  outlineBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  outlineBtnText: { fontSize: 14, fontWeight: '600' },
  prefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowText: { fontSize: 15, fontWeight: '600' },
  chipsRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  chipText: { fontSize: 13, fontWeight: '700' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  logoutText: { color: '#ef4444', fontSize: 15, fontWeight: '700' },
});