import type { ComponentType } from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { tools, type RootStack, type ToolId } from './src/tools'
import FloorAreaScreen from '@local/floor-area/app'
import SignScreen from '@local/sign/app'
import CidrScreen from '@local/cidr/app'
import SzMapScreen from '@local/sz-map/app'
import Home from './src/home'

const Stack = createNativeStackNavigator<RootStack>()

const pages: Record<ToolId, ComponentType> = {
  'floor-area': FloorAreaScreen,
  sign: SignScreen,
  cidr: CidrScreen,
  'sz-map': SzMapScreen,
}

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={Home} options={{ title: '工具' }} />
        {tools.map((tool) => (
          <Stack.Screen
            key={tool.id}
            name={tool.id}
            component={pages[tool.id]}
            options={{ title: tool.name }}
          />
        ))}
      </Stack.Navigator>
    </NavigationContainer>
  )
}
