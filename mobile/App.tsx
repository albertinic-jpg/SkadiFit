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
import { ThemeProvider } from './src/theme/ThemeContext';
import MainTabs from './src/screens/Maintabs';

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
      Alert.alert(
        'Conta criada!',
        'Verifique seu e-mail (ou faça login se a confirmação estiver desativada).'
      );
    }
  }

  if (loadingSession) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#FF6B00" />
      </View>
    );
  }

  // Quando estiver logado, abre o Skadi Fit com tema claro/escuro e abas
  if (session && session.user) {
    return (
      <ThemeProvider>
        <MainTabs />
      </ThemeProvider>
    );
  }

  // Tela de Login / Cadastro
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>
        SKADI <Text style={styles.titleAccent}>FIT</Text>
      </Text>
      <Text style={styles.subtitle}>Treino, Cardio & Evolução</Text>

      <TextInput
        style={styles.input}
        placeholder="Seu e-mail"
        placeholderTextColor="#9E9E9E"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      <TextInput
        style={styles.input}
        placeholder="Sua senha"
        placeholderTextColor="#9E9E9E"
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
    backgroundColor: '#0A0A0A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  titleAccent: {
    color: '#FF6B00',
  },
  subtitle: {
    fontSize: 15,
    color: '#9E9E9E',
    textAlign: 'center',
    marginBottom: 32,
  },
  input: {
    backgroundColor: '#161616',
    color: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#262626',
  },
  button: {
    backgroundColor: '#FF6B00',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
  buttonOutline: {
    borderWidth: 1,
    borderColor: '#262626',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  buttonOutlineText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
});