import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from '@/components/common/Button';
import { useTheme } from '@/components/common/ThemeProvider';
import { apiPost } from '@/services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';

export default function CreateAdminScreen() {
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [nextAdminId, setNextAdminId] = useState<string>('');
  const [fetchingId, setFetchingId] = useState(true);

  // Fetch next available Admin ID on component mount
  React.useEffect(() => {
    const fetchNextAdminId = async () => {
      try {
        setFetchingId(true);
        const token = await AsyncStorage.getItem('token');
        const res = await apiPost('/auth/get-next-admin-id', {}, token || undefined);
        setNextAdminId(res?.nextAdminId || '9001');
      } catch (e) {
        console.error('Failed to fetch next admin ID', e);
        setNextAdminId('9001'); // Default to 9001 if fetch fails
      } finally {
        setFetchingId(false);
      }
    };
    fetchNextAdminId();
  }, []);

  const handleCreate = async () => {
    if (!name || !password) {
      Alert.alert('Missing info', 'Please fill Name and Password.');
      return;
    }

    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('token');
      const res = await apiPost('/auth/register-admin', {
        name,
        password,
      }, token || undefined);

      console.log('Create admin response:', JSON.stringify(res, null, 2));
      
      // Get the created admin ID from response
      const createdAdminId = res?.user?.staffId || res?.staffId || nextAdminId;
      const createdName = res?.user?.name || name;
      
      Alert.alert('Admin created', `Admin ${createdName} (Admin ID: ${createdAdminId}) created successfully.`);
      setName('');
      setPassword('');
      
      // Refresh the next Admin ID for the next creation
      try {
        const nextRes = await apiPost('/auth/get-next-admin-id', {}, token || undefined);
        setNextAdminId(nextRes?.nextAdminId || String(Number(createdAdminId) + 1));
      } catch (e) {
        // If fetch fails, just increment the current ID
        setNextAdminId(String(Number(createdAdminId) + 1));
      }
    } catch (e: any) {
      const msg = e?.message || 'Failed to create admin';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: '#000000' }]}>
      <TouchableOpacity 
        style={styles.backButton}
        onPress={() => router.back()}
      >
        <ArrowLeft size={24} color={theme.colors.text} />
        <Text style={[styles.backText, { color: theme.colors.text }]}>Back</Text>
      </TouchableOpacity>

      <LinearGradient
        colors={isDark ? ['#450A0A', '#7F1D1D'] : ['#27445D', '#27445D']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { borderColor: 'rgba(255,100,100,0.2)', borderWidth: 1.5 }]}
      >
        <Text style={[styles.title, { color: '#FFFFFF' }]}>Create Admin</Text>
        <Text style={[styles.subtitle, { color: '#FECACA' }]}>Add a new admin account</Text>
      </LinearGradient>

      <View style={styles.form}> 
        <View style={[styles.infoBox, { backgroundColor: isDark ? 'rgba(220, 38, 38, 0.1)' : 'rgba(220, 38, 38, 0.05)', borderColor: '#DC2626' }]}>
          {fetchingId ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ActivityIndicator size="small" color="#DC2626" />
              <Text style={[styles.infoText, { color: isDark ? '#FCA5A5' : '#DC2626' }]}>
                Loading next Admin ID...
              </Text>
            </View>
          ) : (
            <Text style={[styles.infoText, { color: isDark ? '#FCA5A5' : '#DC2626' }]}>
              🆔 Next Admin ID: <Text style={{ fontWeight: '700', fontSize: 15 }}>{nextAdminId}</Text>
            </Text>
          )}
        </View>

        <Text style={[styles.label, { color: theme.colors.text }]}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Admin Name"
          placeholderTextColor={theme.colors.textSecondary}
          style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}
        />

        <Text style={[styles.label, { color: theme.colors.text }]}>Password</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Set a password"
          placeholderTextColor={theme.colors.textSecondary}
          style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}
          secureTextEntry
        />

        <Button
          title={loading ? 'Creating…' : 'Create Admin'}
          onPress={handleCreate}
          disabled={loading}
          style={styles.submit}
        />
        {loading && <ActivityIndicator style={{ marginTop: 12 }} color={theme.colors.primary} />}
      </View>

      
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 60,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  backText: {
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
  },
  form: {
    gap: 10,
  },
  infoBox: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  submit: {
    marginTop: 10,
  },
  helpBox: {
    marginTop: 18,
  },
  helpText: {
    fontSize: 12,
  },
});
