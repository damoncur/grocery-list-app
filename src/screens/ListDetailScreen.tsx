import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { v4 as uuidv4 } from 'uuid';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { GroceryItem, GroceryList } from '../types';
import { loadLists, saveLists } from '../storage/listStorage';
import EmptyState from '../components/EmptyState';

interface ListDetailScreenProps {
  route: {
    params: {
      listId: string;
    };
  };
  navigation: {
    setOptions: (opts: { title?: string }) => void;
  };
}

export default function ListDetailScreen({
  route,
  navigation,
}: ListDetailScreenProps) {
  const { listId } = route.params;
  const [list, setList] = useState<GroceryList | null>(null);
  const [allLists, setAllLists] = useState<GroceryList[]>([]);
  const [newItemName, setNewItemName] = useState('');
  const [hideCompleted, setHideCompleted] = useState(false);
  const [isListening, setIsListening] = useState(false);

  // Speech recognition event handlers
  useSpeechRecognitionEvent('start', () => {
    setIsListening(true);
  });

  useSpeechRecognitionEvent('end', () => {
    setIsListening(false);
  });

  useSpeechRecognitionEvent('result', (event) => {
    if (event.isFinal && list) {
      const transcript = event.results[0]?.transcript ?? '';
      addItemsFromVoice(transcript);
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    setIsListening(false);
    if (event.error !== 'no-speech') {
      Alert.alert('Voice Error', event.message || 'Could not recognize speech. Please try again.');
    }
  });

  useFocusEffect(
    useCallback(() => {
      loadLists().then((lists) => {
        setAllLists(lists);
        const found = lists.find((l) => l.id === listId);
        if (found) {
          setList(found);
          navigation.setOptions({ title: found.name });
        }
      });
    }, [listId, navigation])
  );

  const updateList = async (updatedList: GroceryList) => {
    setList(updatedList);
    const updated = allLists.map((l) =>
      l.id === updatedList.id ? updatedList : l
    );
    setAllLists(updated);
    await saveLists(updated);
  };

  const addItem = async () => {
    const name = newItemName.trim();
    if (!name || !list) return;
    const newItem: GroceryItem = {
      id: uuidv4(),
      name,
      completed: false,
    };
    const updatedList = {
      ...list,
      items: [...list.items, newItem],
    };
    await updateList(updatedList);
    setNewItemName('');
  };

  const addItemsFromVoice = async (transcript: string) => {
    if (!transcript.trim() || !list) return;
    // Split by commas, "and", or newlines to support "bananas, milk and eggs"
    const itemNames = transcript
      .split(/,|\band\b|\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (itemNames.length === 0) return;

    const newItems: GroceryItem[] = itemNames.map((name) => ({
      id: uuidv4(),
      name: name.charAt(0).toUpperCase() + name.slice(1),
      completed: false,
    }));

    const updatedList = {
      ...list,
      items: [...list.items, ...newItems],
    };
    await updateList(updatedList);
  };

  const startListening = async () => {
    const { granted } =
      await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!granted) {
      Alert.alert(
        'Permission Required',
        'Microphone and speech recognition permissions are needed for voice input. Please enable them in your device settings.'
      );
      return;
    }
    ExpoSpeechRecognitionModule.start({
      lang: 'en-US',
      interimResults: false,
    });
  };

  const stopListening = () => {
    ExpoSpeechRecognitionModule.stop();
  };

  const toggleItem = async (itemId: string) => {
    if (!list) return;
    const updatedList = {
      ...list,
      items: list.items.map((item) =>
        item.id === itemId ? { ...item, completed: !item.completed } : item
      ),
    };
    await updateList(updatedList);
  };

  const deleteItem = (itemId: string) => {
    Alert.alert('Remove Item', 'Remove this item from the list?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          if (!list) return;
          const updatedList = {
            ...list,
            items: list.items.filter((item) => item.id !== itemId),
          };
          await updateList(updatedList);
        },
      },
    ]);
  };

  const clearCompleted = () => {
    if (!list) return;
    const completedCount = list.items.filter((i) => i.completed).length;
    if (completedCount === 0) return;
    Alert.alert(
      'Clear Completed',
      `Remove ${completedCount} completed ${completedCount === 1 ? 'item' : 'items'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            const updatedList = {
              ...list,
              items: list.items.filter((item) => !item.completed),
            };
            await updateList(updatedList);
          },
        },
      ]
    );
  };

  if (!list) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  const visibleItems = hideCompleted
    ? list.items.filter((i) => !i.completed)
    : list.items;

  const completedCount = list.items.filter((i) => i.completed).length;
  const totalCount = list.items.length;

  const renderItem = ({ item }: { item: GroceryItem }) => (
    <View style={[styles.itemRow, item.completed && styles.itemRowCompleted]}>
      <TouchableOpacity
        style={styles.checkbox}
        onPress={() => toggleItem(item.id)}
        activeOpacity={0.6}
      >
        <View
          style={[
            styles.checkboxInner,
            item.completed && styles.checkboxChecked,
          ]}
        >
          {item.completed && <Text style={styles.checkmark}>✓</Text>}
        </View>
      </TouchableOpacity>
      <Text
        style={[styles.itemName, item.completed && styles.itemNameCompleted]}
        numberOfLines={2}
      >
        {item.name}
      </Text>
      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={() => deleteItem(item.id)}
      >
        <Text style={styles.deleteIcon}>✕</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      {/* Stats bar */}
      <View style={styles.statsBar}>
        <View style={styles.statsLeft}>
          <Text style={styles.statsText}>
            {completedCount}/{totalCount} items done
          </Text>
          {totalCount > 0 && (
            <View style={styles.miniProgress}>
              <View
                style={[
                  styles.miniProgressFill,
                  {
                    width: `${(completedCount / totalCount) * 100}%`,
                  },
                ]}
              />
            </View>
          )}
        </View>
        <View style={styles.statsRight}>
          {completedCount > 0 && (
            <TouchableOpacity
              style={styles.statsAction}
              onPress={() => setHideCompleted(!hideCompleted)}
            >
              <Text style={styles.statsActionText}>
                {hideCompleted ? 'Show' : 'Hide'} Done
              </Text>
            </TouchableOpacity>
          )}
          {completedCount > 0 && (
            <TouchableOpacity
              style={styles.statsAction}
              onPress={clearCompleted}
            >
              <Text style={[styles.statsActionText, styles.clearText]}>
                Clear
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Items list */}
      {visibleItems.length === 0 ? (
        <EmptyState
          icon="📝"
          title={hideCompleted ? 'All Done!' : 'Empty List'}
          subtitle={
            hideCompleted
              ? 'All items are completed. Tap "Show Done" to see them.'
              : 'Add items using the input below'
          }
        />
      ) : (
        <FlatList
          data={visibleItems}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.itemsList}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Voice listening indicator */}
      {isListening && (
        <View style={styles.listeningBar}>
          <ActivityIndicator size="small" color="#4CAF50" />
          <Text style={styles.listeningText}>
            Listening... Say items separated by commas (e.g. "bananas, milk, eggs")
          </Text>
          <TouchableOpacity onPress={stopListening} style={styles.stopBtn}>
            <Text style={styles.stopBtnText}>Stop</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Add item input */}
      <View style={styles.addItemBar}>
        <TextInput
          style={styles.addItemInput}
          placeholder="Add item..."
          placeholderTextColor="#aaa"
          value={newItemName}
          onChangeText={setNewItemName}
          onSubmitEditing={addItem}
          returnKeyType="done"
        />
        <TouchableOpacity
          style={[
            styles.micBtn,
            isListening && styles.micBtnActive,
          ]}
          onPress={isListening ? stopListening : startListening}
          activeOpacity={0.7}
        >
          <Text style={styles.micIcon}>{isListening ? '⏹' : '🎤'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.addItemBtn,
            !newItemName.trim() && styles.addItemBtnDisabled,
          ]}
          onPress={addItem}
          disabled={!newItemName.trim()}
          activeOpacity={0.7}
        >
          <Text style={styles.addItemBtnText}>Add</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  loadingText: {
    textAlign: 'center',
    marginTop: 40,
    color: '#888',
    fontSize: 16,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  statsLeft: {
    flex: 1,
  },
  statsText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  miniProgress: {
    height: 3,
    backgroundColor: '#e8e8e8',
    borderRadius: 2,
    marginTop: 6,
    width: 120,
    overflow: 'hidden',
  },
  miniProgressFill: {
    height: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 2,
  },
  statsRight: {
    flexDirection: 'row',
    gap: 12,
  },
  statsAction: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
  },
  statsActionText: {
    fontSize: 13,
    color: '#4CAF50',
    fontWeight: '600',
  },
  clearText: {
    color: '#e53935',
  },
  itemsList: {
    padding: 16,
    paddingBottom: 16,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  itemRowCompleted: {
    opacity: 0.7,
    backgroundColor: '#f9fdf9',
  },
  checkbox: {
    marginRight: 12,
  },
  checkboxInner: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#ccc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  checkmark: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  itemName: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  itemNameCompleted: {
    textDecorationLine: 'line-through',
    color: '#aaa',
  },
  deleteBtn: {
    padding: 8,
    marginLeft: 8,
  },
  deleteIcon: {
    fontSize: 14,
    color: '#ccc',
    fontWeight: 'bold',
  },
  addItemBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    gap: 10,
  },
  addItemInput: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
  },
  addItemBtn: {
    backgroundColor: '#4CAF50',
    borderRadius: 10,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  addItemBtnDisabled: {
    backgroundColor: '#ccc',
  },
  addItemBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
  },
  micBtn: {
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    width: 46,
    justifyContent: 'center',
    alignItems: 'center',
  },
  micBtnActive: {
    backgroundColor: '#ffebee',
  },
  micIcon: {
    fontSize: 20,
  },
  listeningBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  listeningText: {
    flex: 1,
    fontSize: 13,
    color: '#2e7d32',
  },
  stopBtn: {
    backgroundColor: '#e53935',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  stopBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 13,
  },
});
