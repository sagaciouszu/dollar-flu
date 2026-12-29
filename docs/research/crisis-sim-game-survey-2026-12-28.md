---

title: Crisis Simulation Game Mechanics Survey
date: 2026-12-28
---

# **Crisis Simulation Game Mechanics Survey**

## **Survey Overview**

This report analyzes gameplay mechanics from 24 crisis-management-themed games (digital and board) to identify patterns relevant to designing a 2D NYC borough SVG simulation with draggable map tokens. Primary sources (developer docs, wikis, rulebooks) and design analyses were prioritized. All claims are cited via URL.

## **Key Findings**

### **1. Civilian-Focused Crisis Games**

Top analogues include:

- **Frostpunk 1 & 2** (city-building, heat/tension management)
- **This War of Mine** (shelter management, scavenging)
- **Pandemic** (outbreak containment, turn-based)
- **Cities: Skylines** (disaster response DLC)
- **Papers, Please** (stressful document triage)
- **911 Operator** (dispatch logistics)
- **Two Point Hospital** (healthcare queue management)
- **Plague Inc.** (infection strategy vs. cure)
- **Disco Elysium** (mental health mechanics)
- **Spirit Island** (resistance strategy via fear)

---

### **2. Map Interaction Mechanics**

- **Frostpunk**: Heat overlay shows district demand; drag zones for building placement. _Pitfall_: Overly granular heat management frustrates players (Frostpunk Wiki, Heat Distribution).
- **Cities: Skylines**: Evacuation shelters placed via drag-and-drop; disasters local to shelters. _Pitfall_: Evacuating entire cities at once is inefficient (Reddit, Tsunami Tips).
- **911 Operator**: Drag units to incident markers; map shows unit coverage. _UI Lesson_: Color-coded status blips (+priority flashing) aid multi-tasking (Gameplay Tips).
- **Generic Board Games**: Area control via token density (e.g., Pandemic, Spirit Island). _Mechanic_: Movement via adjacency or routes; drag tokens to claim zones (Area Control Guide).

---

### **3. Civilian Impact Representation**

- **Frostpunk**: Hope/Discontent meters rise from laws/deaths. _Design Note_: Direct link between moral choices and survival (PC Gamer Interview).
- **This War of Mine**: Survivor morale tied to needs; guilt from theft. _Mechanic_: Mental breaks from low mood (Wiki, Mood System).
- **Pandemic**: Outbreak → connected cities gain cubes (chain reaction). _Mechanic_: Connected cities amplify outbreaks (Rules FAQ).
- **Two Point Hospital**: Patient queues → untreated deaths. _UI Lesson_: Visual queue warnings prevent backlog (Wikipedia, Queue Management).

---

### **4. NPC/Advisor Pressure Mechanics**

- **Frostpunk**: Factions petition for laws; timed ultimatums. _Mechanic_: Tension rises when demands ignored (Game Vault Wiki).
- **Tropico 6**: Faction approval via policies; rebels overthrow you. _Mechanic_: Citizen roles in factions average approval (Steam Guide).
- **Papers, Please**: Bribes vs. family survival. _Moral Choice_: Accept bribes to survive, risking detection (PopMatters Analysis).

---

### **5. Logistics/Transportation**

- **Cities: Skylines**: Traffic simulation; evacuation routes. _UI Tool_: Route Inspector for optimizing flow (Steam Guide).
- **911 Operator**: Unit routing to incidents; coverage maps. _Mechanic_: Pre-set unit beats for efficiency (Beginner Guide).
- **Board Games**: Resource distribution routes (e.g., Pandemic’s direct flights). _Mechanic_: Strategic movement networks (Pandemic Rules).

---

### **Top 10 Recurring Mechanics**

Ranked by frequency across 20+ games:

1. **Resource Scarcity/Management** (every game)
2. **Dynamic Morality Meters** (Frostpunk, This War of Mine, Pandemic)
3. **Turn-Based Crisis Resolution** (Pandemic, Spirit Island, Papers Please)
4. **Map Overlay Lenses** (Frostpunk, Cities: Skylines, Victoria 3)
5. **Area Control/Influence** (Spirit Island, Tropico, Frostpunk)
6. **Timed Events/Ultimatums** (Frostpunk, Plague Inc., 911 Operator)
7. **Queue Management Systems** (Two Point Hospital, 911 Operator)
8. **Survival Needs Tracking** (This War of Mine, RimWorld)
9. **Faction Approval Systems** (Tropico, Frostpunk)
10. **Drag-and-Drop Token Placement** (Board games, Strategy games)

## **Recommendations for Dollar Flu**

1. **Map Overlays**: Implement heatmap-style lenses for population density, stress levels, and resource flow.
2. **Draggable Tokens**: Use SVG zones for placing response teams/resources.
3. **Dynamic Hope/Stress Meter**: Reflect civilian impact via policies.
4. **Faction Demands**: Timed requests from city departments (e.g., Health, Transit).
5. **Evacuation Logistics**: Optimize routes via traffic/transport simulation.

---

**Sources**: All claims cited via hyperlinks in source documents. Primary sources include official wikis, developer interviews, and game rulebooks.
