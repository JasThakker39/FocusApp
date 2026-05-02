import 'expo-dev-client';
import { useState, useRef, useEffect } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Text, TouchableOpacity, View, ActivityIndicator } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import TasksScreen from "./screens/TasksScreen";
import ScheduleScreen from "./screens/ScheduleScreen";
import TimerScreen from "./screens/TimerScreen";
import SettingsScreen from "./screens/SettingsScreen";
import TagsSettingsScreen from "./screens/settings/TagsSettingsScreen";
import LabelsSettingsScreen from "./screens/settings/LabelsSettingsScreen";

import { Tag, DEFAULT_TAGS, SessionLabels, DEFAULT_LABELS } from "./types/tag";
import { Task } from "./types/task";
import { Block } from "./types/block";
import { RootStackParamList } from "./types/navigation";
import { save, load, clearAll, KEYS } from "./storage/storage";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<RootStackParamList>();

function dateKey(date: Date): string {
  return date.toLocaleDateString("en-CA");
}

// ── Tab navigator — defined outside App so it's never recreated ──
type TabProps = {
  navigation: any;
  tags: Tag[];
  tasks: Task[];
  setTasks: (tasks: Task[]) => void;
  nextId: React.MutableRefObject<number>;
  onScheduleTask: (task: Task, date: Date, start: Date, end: Date) => void;
  allBlocks: Record<string, Block[]>;
  setAllBlocks: React.Dispatch<React.SetStateAction<Record<string, Block[]>>>;
  labels: SessionLabels;
};

function TabScreens({
  navigation,
  tags,
  tasks,
  setTasks,
  nextId,
  onScheduleTask,
  allBlocks,
  setAllBlocks,
  labels,
}: TabProps) {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: true,
        tabBarActiveTintColor: "#1D9E75",
        tabBarInactiveTintColor: "#888",
        headerRight: () => (
          <TouchableOpacity
            onPress={() => navigation.navigate("Settings")}
            style={{ marginRight: 16 }}
          >
            <Text style={{ fontSize: 20 }}>⚙️</Text>
          </TouchableOpacity>
        ),
      }}
    >
      <Tab.Screen name="Tasks" options={{ tabBarIcon: () => <Text>✅</Text> }}>
        {() => (
          <TasksScreen
            tags={tags}
            tasks={tasks}
            setTasks={setTasks}
            nextId={nextId}
            onScheduleTask={onScheduleTask}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Schedule"
        options={{ tabBarIcon: () => <Text>📅</Text> }}
      >
        {() => (
          <ScheduleScreen allBlocks={allBlocks} setAllBlocks={setAllBlocks} />
        )}
      </Tab.Screen>

      <Tab.Screen name="Timer" options={{ tabBarIcon: () => <Text>⏱️</Text> }}>
        {() => <TimerScreen labels={labels} allBlocks={allBlocks} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

export default function App() {
  const [tags, setTags] = useState<Tag[]>(DEFAULT_TAGS);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [labels, setLabels] = useState<SessionLabels>(DEFAULT_LABELS);
  const [allBlocks, setAllBlocks] = useState<Record<string, Block[]>>({});
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const nextId = useRef(1);

  // ── Load all persisted data on startup ──
  useEffect(() => {
    async function loadAll() {
      try {
        const [savedTasks, savedTags, savedSettings, savedBlocks] =
          await Promise.all([
            load<Task[]>(KEYS.TASKS, []),
            load<Tag[]>(KEYS.TAGS, DEFAULT_TAGS),
            load<{ labels: SessionLabels; nextId: number }>(KEYS.SETTINGS, {
              labels: DEFAULT_LABELS,
              nextId: 1,
            }),
            load<Record<string, Block[]>>(KEYS.BLOCKS, {}),
          ]);

        setTasks(savedTasks);
        setTags(savedTags);
        setLabels(savedSettings.labels);
        setAllBlocks(savedBlocks);
        nextId.current = savedSettings.nextId;
        setLoaded(true);
      } catch (e) {
        console.error("Failed to load app data:", e);
        setLoadError(true);
        setLoaded(true); // still show app, just with defaults
      }
    }
    loadAll();
  }, []);

  // ── Persist on change ──
  useEffect(() => {
    if (!loaded) return;
    save(KEYS.TASKS, tasks);
  }, [tasks]);
  useEffect(() => {
    if (!loaded) return;
    save(KEYS.TAGS, tags);
  }, [tags]);
  useEffect(() => {
    if (!loaded) return;
    save(KEYS.BLOCKS, allBlocks);
  }, [allBlocks]);
  useEffect(() => {
    if (!loaded) return;
    save(KEYS.SETTINGS, { labels, nextId: nextId.current });
  }, [labels]);

  // ── Schedule a task — creates a block in the schedule ──
  function handleScheduleTask(task: Task, date: Date, start: Date, end: Date) {
    const key = dateKey(date);
    const tag = tags.find((t) => t.id === task.tagId);
    const colorIndex = tag ? tags.indexOf(tag) % 6 : 0;
    const startMins = start.getHours() * 60 + start.getMinutes();
    const endMins = end.getHours() * 60 + end.getMinutes();

    const newBlock: Block = {
      id: Date.now(),
      title: task.label,
      startHour: start.getHours(),
      startMinute: start.getMinutes(),
      durationMinutes: endMins - startMins,
      colorIndex,
      taskId: task.id,
    };

    if (task.scheduledDate) {
      const oldKey = task.scheduledDate;
      setAllBlocks((prev) => ({
        ...prev,
        [oldKey]: (prev[oldKey] ?? []).filter((b) => b.taskId !== task.id),
        [key]: [
          ...(prev[key] ?? []).filter((b) => b.taskId !== task.id),
          newBlock,
        ],
      }));
    } else {
      setAllBlocks((prev) => ({
        ...prev,
        [key]: [...(prev[key] ?? []), newBlock],
      }));
    }
  }

  // ── Loading screen ──
  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#1D9E75" />
      </View>
    );
  }

  // ── Error banner (non-blocking) ──
  if (loadError) {
    console.warn("App loaded with defaults due to storage error.");
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen name="Main" options={{ headerShown: false }}>
            {({ navigation }) => (
              <TabScreens
                navigation={navigation}
                tags={tags}
                tasks={tasks}
                setTasks={setTasks}
                nextId={nextId}
                onScheduleTask={handleScheduleTask}
                allBlocks={allBlocks}
                setAllBlocks={setAllBlocks}
                labels={labels}
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="Settings" options={{ title: "Settings" }}>
            {({ navigation }) => <SettingsScreen navigation={navigation} />}
          </Stack.Screen>

          <Stack.Screen name="TagsSettings" options={{ title: "Manage tags" }}>
            {() => <TagsSettingsScreen tags={tags} setTags={setTags} />}
          </Stack.Screen>

          <Stack.Screen
            name="LabelsSettings"
            options={{ title: "Session labels" }}
          >
            {() => (
              <LabelsSettingsScreen labels={labels} setLabels={setLabels} />
            )}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
