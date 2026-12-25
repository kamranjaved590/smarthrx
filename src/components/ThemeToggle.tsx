import { Moon, Sun, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTheme } from '@/components/ThemeProvider';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className="relative rounded-full hover:bg-accent/10 group"
        >
          <Sun className="h-5 w-5 rotate-0 scale-100 transition-all duration-300 dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all duration-300 dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent 
        align="end" 
        className="bg-card/95 backdrop-blur-xl border border-border/50 shadow-xl mt-2"
      >
        <DropdownMenuItem 
          onClick={() => setTheme('light')}
          className="cursor-pointer gap-2 rounded-lg"
        >
          <Sun className="h-4 w-4" />
          <span className="font-medium">Light</span>
          {theme === 'light' && (
            <span className="ml-auto h-2 w-2 rounded-full bg-primary animate-pulse"></span>
          )}
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={() => setTheme('dark')}
          className="cursor-pointer gap-2 rounded-lg"
        >
          <Moon className="h-4 w-4" />
          <span className="font-medium">Dark</span>
          {theme === 'dark' && (
            <span className="ml-auto h-2 w-2 rounded-full bg-primary animate-pulse"></span>
          )}
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={() => setTheme('system')}
          className="cursor-pointer gap-2 rounded-lg"
        >
          <Monitor className="h-4 w-4" />
          <span className="font-medium">System</span>
          {theme === 'system' && (
            <span className="ml-auto h-2 w-2 rounded-full bg-primary animate-pulse"></span>
          )}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
