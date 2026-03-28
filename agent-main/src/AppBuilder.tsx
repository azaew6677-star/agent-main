import { useState, useEffect, useRef } from 'react';
import { Play, Pause, Brain, Eye, ChevronRight, ChevronDown, Code, Folder, FileCode, CirclePlay as PlayCircle, MessageSquare, Sparkles, LayoutGrid as Layout, FolderOpen, ArrowRight, Loader as Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Editor from '@monaco-editor/react';

interface FileNode {
  id: string;
  name: string;
  type: 'file' | 'folder';
  content?: string;
  children?: FileNode[];
  isOpen?: boolean;
  language?: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  type?: 'text' | 'code' | 'suggestion' | 'error' | 'success';
}

interface ProjectState {
  name: string;
  files: FileNode[];
  activeFile: string | null;
  isRunning: boolean;
  buildStatus: 'idle' | 'building' | 'success' | 'error';
  buildOutput: string[];
}

const DEFAULT_CONTENT = 'import { useState } from "react";\n\nfunction App() {\n  const [count, setCount] = useState(0);\n\n  return (\n    <div className="min-h-screen bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">\n      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4">\n        <h1 className="text-3xl font-bold text-gray-800 mb-6 text-center">\n          Привет, React!\n        </h1>\n        <p className="text-gray-600 mb-6 text-center">\n          Это ваше первое приложение, созданное с помощью AI App Builder\n        </p>\n        <div className="flex flex-col items-center gap-4">\n          <div className="text-5xl font-bold text-blue-600 mb-4">\n            {count}\n          </div>\n          <div className="flex gap-4">\n            <button\n              onClick={() => setCount(c => c + 1)}\n              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-semibold"\n            >\n              + Увеличить\n            </button>\n            <button\n              onClick={() => setCount(c => c - 1)}\n              className="px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors font-semibold"\n            >\n              - Уменьшить\n            </button>\n          </div>\n        </div>\n      </div>\n    </div>\n  );\n}\n\nexport default App;';

const DEFAULT_FILES: FileNode[] = [
  {
    id: 'root',
    name: 'my-app',
    type: 'folder',
    isOpen: true,
    children: [
      {
        id: 'src',
        name: 'src',
        type: 'folder',
        isOpen: true,
        children: [
          {
            id: 'app-tsx',
            name: 'App.tsx',
            type: 'file',
            language: 'typescript',
            content: DEFAULT_CONTENT
          }
        ]
      }
    ]
  }
];

const AI_SUGGESTIONS = [
  'Создай карточку товара с изображением и ценой',
  'Добавь форму регистрации с валидацией',
  'Сделай тёмную тему для приложения',
  'Создай навигационное меню с анимацией',
];

const FILE_ICONS: Record<string, any> = {
  'App.tsx': Code,
  'main.tsx': Code,
  'src': Folder,
  '.tsx': Code,
};

export default function AppBuilder() {
  const [project, setProject] = useState<ProjectState>({
    name: 'my-app',
    files: JSON.parse(JSON.stringify(DEFAULT_FILES)),
    activeFile: 'app-tsx',
    isRunning: false,
    buildStatus: 'idle',
    buildOutput: []
  });
  
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: 'Привет! Я ваш ИИ-помощник. Я могу помочь вам создать любое веб-приложение. Просто опишите, что вы хотите создать, и я напишу код за вас!',
      timestamp: new Date(),
      type: 'text'
    }
  ]);
  
  const [inputMessage, setInputMessage] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chatOpen, setChatOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'code' | 'preview'>('code');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const findFileById = (files: FileNode[], id: string): FileNode | null => {
    for (const file of files) {
      if (file.id === id) return file;
      if (file.children) {
        const found = findFileById(file.children, id);
        if (found) return found;
      }
    }
    return null;
  };

  const updateFileContent = (files: FileNode[], id: string, content: string): FileNode[] => {
    return files.map(file => {
      if (file.id === id) {
        return { ...file, content };
      }
      if (file.children) {
        return { ...file, children: updateFileContent(file.children, id, content) };
      }
      return file;
    });
  };

  const toggleFolder = (files: FileNode[], id: string): FileNode[] => {
    return files.map(file => {
      if (file.id === id && file.type === 'folder') {
        return { ...file, isOpen: !file.isOpen };
      }
      if (file.children) {
        return { ...file, children: toggleFolder(file.children, id) };
      }
      return file;
    });
  };

  const handleFileClick = (file: FileNode) => {
    if (file.type === 'folder') {
      setProject(prev => ({
        ...prev,
        files: toggleFolder(prev.files, file.id)
      }));
    } else {
      setProject(prev => ({
        ...prev,
        activeFile: file.id
      }));
    }
  };

  const handleCodeChange = (value: string | undefined) => {
    if (project.activeFile && value !== undefined) {
      setProject(prev => ({
        ...prev,
        files: updateFileContent(prev.files, prev.activeFile!, value)
      }));
    }
  };

  const getActiveFile = () => {
    return findFileById(project.files, project.activeFile!);
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');

    setTimeout(() => {
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: 'Я понял вашу задачу! Опишите подробнее, что именно вы хотите создать, и я напишу соответствующий код!',
        timestamp: new Date(),
        type: 'text'
      }]);
    }, 1000);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    setInputMessage(suggestion);
  };

  const handleRun = () => {
    setProject(prev => ({ ...prev, isRunning: true, buildStatus: 'success' }));
  };

  const handleStop = () => {
    setProject(prev => ({ ...prev, isRunning: false, buildStatus: 'idle', buildOutput: [] }));
  };

  const renderFileTree = (files: FileNode[], level: number = 0) => {
    return files.map(file => {
      const Icon = FILE_ICONS[file.name] || FILE_ICONS['.' + file.name.split('.').pop()] || (file.type === 'folder' ? Folder : FileCode);
      
      return (
        <div key={file.id}>
          <motion.div
            className={'flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-700 rounded-lg ' + (project.activeFile === file.id ? 'bg-blue-900' : '')}
            style={{ paddingLeft: (level * 16 + 12) + 'px' }}
            onClick={() => handleFileClick(file)}
          >
            <Icon className="w-4 h-4 text-gray-400" />
            <span className="text-sm text-gray-300">{file.name}</span>
            {file.type === 'folder' && (
              file.isOpen ? <ChevronDown className="w-3 h-3 ml-auto" /> : <ChevronRight className="w-3 h-3 ml-auto" />
            )}
          </motion.div>
          {file.type === 'folder' && file.isOpen && file.children && (
            renderFileTree(file.children, level + 1)
          )}
        </div>
      );
    });
  };

  const activeFile = getActiveFile();

  return (
    <div className="h-screen bg-gray-900 flex flex-col overflow-hidden">
      <header className="bg-gray-800 border-b border-gray-700 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold text-white">AI App Builder</h1>
          </div>
          
          <div className="flex items-center gap-2 ml-8">
            <button
              onClick={handleRun}
              disabled={project.isRunning}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white rounded-lg transition-colors"
            >
              {project.isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{project.isRunning ? 'Запущено' : 'Запустить'}</span>
            </button>
            
            {project.isRunning && (
              <button
                onClick={handleStop}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
              >
                <Pause className="w-4 h-4" />
                <span>Остановить</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg">
            <FolderOpen className="w-5 h-5" />
          </button>
          <button onClick={() => setChatOpen(!chatOpen)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg">
            <MessageSquare className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <AnimatePresence>
          {sidebarOpen && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 280, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="bg-gray-800 border-r border-gray-700 overflow-hidden"
            >
              <div className="p-4">
                <h2 className="text-sm font-semibold text-gray-400 uppercase mb-4">Файлы</h2>
                <div className="space-y-1">{renderFileTree(project.files)}</div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="bg-gray-800 border-b border-gray-700 px-4 py-2 flex items-center gap-2">
            <button
              onClick={() => setActiveTab('code')}
              className={'flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ' + (activeTab === 'code' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white')}
            >
              <Code className="w-4 h-4" />
              <span>Код</span>
            </button>
            <button
              onClick={() => setActiveTab('preview')}
              className={'flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ' + (activeTab === 'preview' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white')}
            >
              <Eye className="w-4 h-4" />
              <span>Предпросмотр</span>
            </button>
          </div>

          <div className="flex-1 overflow-hidden">
            {activeTab === 'code' ? (
              <div className="h-full">
                {activeFile ? (
                  <Editor
                    height="100%"
                    language={activeFile.language || 'typescript'}
                    value={activeFile.content || ''}
                    onChange={handleCodeChange}
                    theme="vs-dark"
                    options={{
                      minimap: { enabled: false },
                      fontSize: 14,
                      lineNumbers: 'on',
                      wordWrap: 'on',
                      automaticLayout: true,
                    }}
                  />
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-500">
                    Выберите файл для редактирования
                  </div>
                )}
              </div>
            ) : (
              <div className="h-full bg-white">
                {project.isRunning ? (
                  <iframe
                    srcDoc={'<!DOCTYPE html><html><head><script src="https://unpkg.com/react@18/umd/react.development.js"></script><script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script><script src="https://unpkg.com/@babel/standalone/babel.min.js"></script><script src="https://cdn.tailwindcss.com"></script></head><body><div id="root"></div><script type="text/babel">const { useState } = React; let code = `' + (activeFile?.content || '') + '`.replace("export default App;", "").replace("export default function App()", "function App()"); try { eval(code); ReactDOM.createRoot(document.getElementById("root")).render(<App />); } catch (error) { document.getElementById("root").innerHTML = "<div style=\\"color: red; padding: 20px;\\"><h3>Ошибка:</h3><pre>" + error.message + "</pre></div>"; }</script></body></html>'}
                    className="w-full h-full border-0"
                    title="Preview"
                  />
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-500">
                    <div className="text-center">
                      <PlayCircle className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                      <p>Нажмите "Запустить" для предпросмотра</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <AnimatePresence>
          {chatOpen && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 400, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="bg-gray-800 border-l border-gray-700 flex flex-col overflow-hidden"
            >
              <div className="p-4 border-b border-gray-700">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Brain className="w-5 h-5 text-blue-400" />
                  ИИ Помощник
                </h2>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((message) => (
                  <motion.div
                    key={message.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={'flex ' + (message.role === 'user' ? 'justify-end' : 'justify-start')}
                  >
                    <div
                      className={'max-w-[85%] rounded-lg p-3 ' + (message.role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-100')}
                    >
                      <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    </div>
                  </motion.div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              <div className="px-4 py-2 border-t border-gray-700">
                <p className="text-xs text-gray-400 mb-2">Попробуйте:</p>
                <div className="flex flex-wrap gap-2">
                  {AI_SUGGESTIONS.map((suggestion, i) => (
                    <button
                      key={i}
                      onClick={() => handleSuggestionClick(suggestion)}
                      className="text-xs px-2 py-1 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded transition-colors"
                    >
                      {suggestion.substring(0, 30)}...
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 border-t border-gray-700">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Опишите, что хотите создать..."
                    className="flex-1 px-4 py-2 bg-gray-700 text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    onClick={handleSendMessage}
                    disabled={!inputMessage.trim()}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded-lg transition-colors"
                  >
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
