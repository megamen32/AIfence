package main

import (
	"github.com/airlockrun/agentsdk"
	"github.com/airlockrun/agentsdk/openai"
)

func main() { newAgent().Serve() }
func newAgent() *agentsdk.Agent {
	a := agentsdk.New(agentsdk.Config{Description: "Персональный кабинет коммуникаций. Поиск сообщений, переписки, черновики и согласованные действия через UserIO.", Icon: "💬"})
	if err := openai.RegisterWithService(a, "model_api",
		openai.Model{ID: "chat", Slot: "userio_chat", Capability: agentsdk.CapText, Description: "UserIO text analysis and summaries"},
		openai.Model{ID: "embedding", Slot: "userio_embedding", Capability: agentsdk.CapEmbedding, Description: "UserIO semantic search"},
		openai.Model{ID: "transcribe", Slot: "userio_transcribe", Capability: agentsdk.CapTranscription, Description: "UserIO audio transcription"},
	); err != nil {
		panic(err)
	}
	a.RegisterMCP(&agentsdk.MCP{Slug: "userio", Name: "UserIO — локальный экземпляр", URL: "http://localhost:42193/mcp", AuthMode: agentsdk.MCPAuthOAuthDiscovery, BindingMode: agentsdk.BindingPerUser, Scopes: []string{"userio"}})
	a.AddInstruction(&agentsdk.Instruction{Text: "Use the UserIO MCP capabilities for communication tasks. Discover the available tools and their schemas. Use only the caller's own connected accounts. If UserIO is not authorized, ask the user to connect UserIO in the app settings. Never substitute another account. Follow the provider's approval and exact draft semantics; never repeat a mutation whose outcome is unknown. Report success only from a confirmed receipt."})
	a.RegisterSuggestedPrompt(agentsdk.SuggestedPrompt{Title: "Мои аккаунты", Prompt: "Покажи мои подключённые аккаунты в UserIO."})
	a.RegisterSuggestedPrompt(agentsdk.SuggestedPrompt{Title: "Мои сообщения", Prompt: "Покажи непрочитанные сообщения из моих аккаунтов."})
	registerCabinet(a)
	return a
}
