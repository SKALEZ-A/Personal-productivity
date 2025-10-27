import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, X, Play, Square } from 'lucide-react';

interface VoiceAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  onCommand: (command: string, params: any) => void;
}

export const VoiceAssistant: React.FC<VoiceAssistantProps> = ({
  isOpen,
  onClose,
  onCommand
}) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (isOpen && 'webkitSpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onstart = () => {
        setIsListening(true);
        setTranscript('');
        setResponse('');
      };

      recognitionRef.current.onresult = (event: any) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcriptPart = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcriptPart;
          } else {
            interimTranscript += transcriptPart;
          }
        }

        setTranscript(finalTranscript || interimTranscript);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
        if (transcript) {
          processCommand(transcript);
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
        setResponse('Sorry, I didn\'t catch that. Please try again.');
      };
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [isOpen]);

  const startListening = () => {
    if (recognitionRef.current && !isListening) {
      recognitionRef.current.start();
    }
  };

  const stopListening = () => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
    }
  };

  const processCommand = async (command: string) => {
    setIsProcessing(true);
    setResponse('Processing your request...');

    try {
      // Mock command processing - in real app this would use NLP
      const lowerCommand = command.toLowerCase();

      if (lowerCommand.includes('start') && lowerCommand.includes('timer')) {
        setResponse('Starting a 25-minute focus session...');
        // Trigger focus session start
        setTimeout(() => {
          onCommand('start_focus', { duration: 25 });
          onClose();
        }, 1000);
      } else if (lowerCommand.includes('create') && lowerCommand.includes('task')) {
        const taskTitle = command.replace(/create a? task/i, '').trim();
        setResponse(`Creating task: "${taskTitle}"`);
        setTimeout(() => {
          onCommand('create_task', { title: taskTitle });
          onClose();
        }, 1000);
      } else if (lowerCommand.includes('add') && lowerCommand.includes('note')) {
        const noteContent = command.replace(/add a? note/i, '').trim();
        setResponse(`Creating note: "${noteContent}"`);
        setTimeout(() => {
          onCommand('create_note', { content: noteContent });
          onClose();
        }, 1000);
      } else if (lowerCommand.includes('show') && lowerCommand.includes('tasks')) {
        setResponse('Opening tasks page...');
        setTimeout(() => {
          onCommand('navigate', { page: 'tasks' });
          onClose();
        }, 1000);
      } else if (lowerCommand.includes('start') && lowerCommand.includes('time tracking')) {
        setResponse('Starting time tracking...');
        setTimeout(() => {
          onCommand('start_time_tracking', {});
          onClose();
        }, 1000);
      } else {
        setResponse('I\'m not sure how to help with that. Try saying "start timer", "create task [title]", or "show tasks".');
      }
    } catch (error) {
      setResponse('Sorry, there was an error processing your request.');
    } finally {
      setIsProcessing(false);
    }
  };

  const getVoiceLevel = () => {
    // Mock voice level visualization
    return Math.random() * 100;
  };

  if (!isOpen) return null;

  return (
    <div className="voice-assistant-overlay" onClick={onClose}>
      <div className="voice-assistant-modal" onClick={(e) => e.stopPropagation()}>
        <div className="voice-assistant-header">
          <h2>Voice Assistant</h2>
          <button className="voice-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="voice-assistant-content">
          <div className="voice-visualization">
            <div className="voice-circle">
              {isListening && (
                <div className="voice-waves">
                  {[...Array(4)].map((_, i) => (
                    <div
                      key={i}
                      className="voice-wave"
                      style={{
                        height: `${20 + getVoiceLevel() * 0.5}px`,
                        animationDelay: `${i * 0.1}s`
                      }}
                    />
                  ))}
                </div>
              )}
              <div className="voice-icon">
                {isListening ? (
                  <Mic size={48} className="listening" />
                ) : isProcessing ? (
                  <div className="processing-spinner" />
                ) : (
                  <MicOff size={48} />
                )}
              </div>
            </div>
          </div>

          <div className="voice-status">
            {isListening && <p>Listening... Speak your command</p>}
            {isProcessing && <p>Processing your request...</p>}
            {!isListening && !isProcessing && !transcript && (
              <p>Click the microphone to start speaking</p>
            )}
          </div>

          {transcript && (
            <div className="voice-transcript">
              <h4>You said:</h4>
              <p>"{transcript}"</p>
            </div>
          )}

          {response && (
            <div className="voice-response">
              <h4>Assistant:</h4>
              <p>{response}</p>
            </div>
          )}

          <div className="voice-controls">
            {!isListening ? (
              <button
                className="btn btn-primary btn-lg voice-btn"
                onClick={startListening}
                disabled={isProcessing}
              >
                <Mic size={20} />
                Start Listening
              </button>
            ) : (
              <button
                className="btn btn-danger btn-lg voice-btn"
                onClick={stopListening}
              >
                <Square size={20} />
                Stop Listening
              </button>
            )}
          </div>

          <div className="voice-examples">
            <h4>Try saying:</h4>
            <div className="examples-list">
              <span className="example">"Start a 25 minute timer"</span>
              <span className="example">"Create task review code"</span>
              <span className="example">"Add note meeting summary"</span>
              <span className="example">"Show my tasks"</span>
              <span className="example">"Start time tracking"</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
