import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { Session } from '@supabase/supabase-js';
import { supabase } from './src/lib/supabase';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loadingAction, setLoadingAction] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoadingSession(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleSignIn() {
    if (!email || !password) {
      Alert.alert('Atenção', 'Preencha e-mail e senha.');
      return;
    }
    setLoadingAction(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoadingAction(false);
    if (error) Alert.alert('Erro ao entrar', error.message);
  }

  async function handleSignUp() {
    if (!email || !password) {
      Alert.alert('Atenção', 'Preencha e-mail e senha.');
      return;
    }
    setLoadingAction(true);
    const { error } = await supabase.auth.signUp({ email, password });
    setLoadingAction(false);
    if (error) {
      Alert.alert('Erro ao cadastrar', error.message);
    } else {
      Alert.alert('Conta criada!', 'Verifique seu e-mail (ou faça login se a confirmação estiver desativada).');
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  if (loadingSession) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    );
  }

  // Tela inicial provisória após o login
  if (session && session.user) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Fit Bip 6</Text>
        <Text style={styles.subtitle}>Conectado como: {session.user.email}</Text>

        <TouchableOpacity style={styles.buttonOutline} onPress={handleSignOut}>
          <Text style={styles.buttonOutlineText}>Sair da conta</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // Tela de Login / Cadastro
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Fit Bip 6</Text>
      <Text style={styles.subtitle}>Treino, Cardio & Evolução</Text>

      <TextInput
        style={styles.input}
        placeholder="Seu e-mail"
        placeholderTextColor="#9ca3af"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      <TextInput
        style={styles.input}
        placeholder="Sua senha"
        placeholderTextColor="#9ca3af"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <TouchableOpacity
        style={styles.button}
        onPress={handleSignIn}
        disabled={loadingAction}
      >
        <Text style={styles.buttonText}>{loadingAction ? 'Aguarde...' : 'Entrar'}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.buttonOutline}
        onPress={handleSignUp}
        disabled={loadingAction}
      >
        <Text style={styles.buttonOutlineText}>Criar conta</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: '#111827',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: '#111827',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#f9fafb',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#9ca3af',
    textAlign: 'center',
    marginBottom: 32,
  },
  input: {
    backgroundColor: '#1f2937',
    color: '#f9fafb',
    padding: 14,
    borderRadius: 10,
    marginBottom: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#374151',
  },
  button: {
    backgroundColor: '#3b82f6',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  buttonOutline: {
    borderWidth: 1,
    borderColor: '#374151',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  buttonOutlineText: {
    color: '#d1d5db',
    fontWeight: '600',
    fontSize: 16,
  },
});