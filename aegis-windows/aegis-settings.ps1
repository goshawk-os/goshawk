# Aegis Browser for Windows 10/11 - Native WPF Settings, Theme, Layout & Extensions Firewall GUI
# Zero external dependencies | Pure ASCII for Windows PowerShell 5.1+ compatibility
$ErrorActionPreference = "Stop"

try {
    Add-Type -AssemblyName PresentationFramework
    Add-Type -AssemblyName PresentationCore
    Add-Type -AssemblyName WindowsBase

    $ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
    $CorePs1 = Join-Path $ScriptDir "aegis-core.ps1"
    $DataDir = Join-Path $env:LOCALAPPDATA "Aegis"
    $ConfigFile = Join-Path $DataDir "config.json"
    $FirewallFile = Join-Path $DataDir "firewall.json"

    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $CorePs1 -SyncOnly

    function Read-JsonFile($path) {
        if (Test-Path -LiteralPath $path) {
            return Get-Content -Raw -LiteralPath $path | ConvertFrom-Json
        }
        return $null
    }

    $cfgObj = Read-JsonFile $ConfigFile
    $fwObj = Read-JsonFile $FirewallFile

    [xml]$xaml = @"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="Aegis Settings and Extensions Firewall"
        Height="590" Width="760"
        WindowStartupLocation="CenterScreen"
        Background="#0B0F17" Foreground="#F1F5F9"
        FontFamily="Segoe UI">
  <Window.Resources>
    <Style TargetType="Button">
      <Setter Property="Background" Value="#182032"/>
      <Setter Property="Foreground" Value="#F1F5F9"/>
      <Setter Property="BorderBrush" Value="#2D3A54"/>
      <Setter Property="BorderThickness" Value="1"/>
      <Setter Property="Padding" Value="12,6"/>
      <Setter Property="Cursor" Value="Hand"/>
    </Style>
    <Style TargetType="ComboBox">
      <Setter Property="Foreground" Value="#0F172A"/>
      <Setter Property="Padding" Value="8,5"/>
    </Style>
    <Style TargetType="TextBox">
      <Setter Property="Background" Value="#131926"/>
      <Setter Property="Foreground" Value="#F1F5F9"/>
      <Setter Property="BorderBrush" Value="#2D3A54"/>
      <Setter Property="Padding" Value="6,4"/>
    </Style>
    <Style TargetType="CheckBox">
      <Setter Property="Foreground" Value="#E2E8F0"/>
      <Setter Property="Margin" Value="0,4,0,4"/>
    </Style>
  </Window.Resources>
  <Grid Margin="18">
    <Grid.RowDefinitions>
      <RowDefinition Height="Auto"/>
      <RowDefinition Height="*"/>
      <RowDefinition Height="Auto"/>
    </Grid.RowDefinitions>

    <DockPanel Grid.Row="0" Margin="0,0,0,14">
      <StackPanel DockPanel.Dock="Left">
        <TextBlock Text="Aegis Browser for Windows" FontSize="20" FontWeight="Bold" Foreground="#F8FAFC"/>
        <TextBlock Text="Zero Telemetry | Built-in uBlock Origin | Extensions Firewall | Compact Chrome" FontSize="12" Foreground="#94A3B8" Margin="0,3,0,0"/>
      </StackPanel>
      <StackPanel Orientation="Horizontal" DockPanel.Dock="Right" HorizontalAlignment="Right" VerticalAlignment="Center">
        <Button x:Name="BtnLaunchIncognito" Content="Incognito" Margin="0,0,8,0" Background="#2B2246" BorderBrush="#7C3AED"/>
        <Button x:Name="BtnLaunchAegis" Content="Launch Aegis" Background="#0084FF" BorderBrush="#38BDF8" FontWeight="SemiBold"/>
      </StackPanel>
    </DockPanel>

    <TabControl Grid.Row="1" Background="#111723" BorderBrush="#243047">
      <TabItem Header="  Theme &amp; Layout  ">
        <ScrollViewer VerticalScrollBarVisibility="Auto">
          <StackPanel Margin="16">
            <TextBlock Text="Theme Sync" FontSize="14" FontWeight="SemiBold" Foreground="#F8FAFC"/>
            <TextBlock Text="Match Windows Light/Dark automatically or choose any Goshawk OS theme." FontSize="11.5" Foreground="#94A3B8" Margin="0,2,0,8"/>
            <ComboBox x:Name="CmbTheme" Width="280" HorizontalAlignment="Left" Margin="0,0,0,16">
              <ComboBoxItem Content="Auto (Match Windows Theme)" Tag="auto"/>
              <ComboBoxItem Content="Goshawk Dark" Tag="dark"/>
              <ComboBoxItem Content="Goshawk Soft Dove Light" Tag="light"/>
              <ComboBoxItem Content="Goshawk Coast Dark" Tag="coast-dark"/>
              <ComboBoxItem Content="Goshawk Coast Light" Tag="coast-light"/>
            </ComboBox>

            <TextBlock Text="Top Chrome Layout" FontSize="14" FontWeight="SemiBold" Foreground="#F8FAFC"/>
            <TextBlock Text="Keep the top bar compact to maximize viewport space for websites." FontSize="11.5" Foreground="#94A3B8" Margin="0,2,0,8"/>
            <ComboBox x:Name="CmbLayout" Width="280" HorizontalAlignment="Left" Margin="0,0,0,16">
              <ComboBoxItem Content="Minimal Top Tabs (Default)" Tag="minimal"/>
              <ComboBoxItem Content="One-Line Ultra-Compact" Tag="oneline"/>
            </ComboBox>

            <TextBlock Text="Bookmarks Bar Under URL Box" FontSize="14" FontWeight="SemiBold" Foreground="#F8FAFC"/>
            <ComboBox x:Name="CmbBookmarks" Width="280" HorizontalAlignment="Left" Margin="0,6,0,16">
              <ComboBoxItem Content="Always Show (Compact 24px)" Tag="always"/>
              <ComboBoxItem Content="New Tab Only" Tag="newtab"/>
              <ComboBoxItem Content="Hidden" Tag="hidden"/>
            </ComboBox>

            <StackPanel Orientation="Horizontal" Margin="0,8,0,0">
              <Button x:Name="BtnShortcuts" Content="Create Desktop &amp; Start Menu Shortcuts" Margin="0,0,10,0"/>
              <Button x:Name="BtnCheckUpdate" Content="Check for Updates"/>
            </StackPanel>
            <TextBlock x:Name="TxtUpdateStatus" Text="Aegis v1.0.0 - Ready" FontSize="11.5" Foreground="#94A3B8" Margin="0,8,0,0"/>
          </StackPanel>
        </ScrollViewer>
      </TabItem>

      <TabItem Header="  Privacy &amp; Search  ">
        <StackPanel Margin="16">
          <TextBlock Text="Privacy-Only Default Search Engine" FontSize="14" FontWeight="SemiBold" Foreground="#F8FAFC"/>
          <TextBlock Text="Google, Bing, and Amazon tracking engines are excluded." FontSize="11.5" Foreground="#94A3B8" Margin="0,2,0,8"/>
          <ComboBox x:Name="CmbSearch" Width="280" HorizontalAlignment="Left" Margin="0,0,0,16">
            <ComboBoxItem Content="DuckDuckGo" Tag="DuckDuckGo"/>
            <ComboBoxItem Content="Startpage" Tag="Startpage"/>
            <ComboBoxItem Content="Brave Search" Tag="Brave Search"/>
            <ComboBoxItem Content="Qwant" Tag="Qwant"/>
            <ComboBoxItem Content="SearXNG" Tag="SearXNG"/>
            <ComboBoxItem Content="Mojeek" Tag="Mojeek"/>
          </ComboBox>

          <TextBlock Text="Anti-Fingerprinting Protection" FontSize="14" FontWeight="SemiBold" Foreground="#F8FAFC" Margin="0,0,0,2"/>
          <TextBlock Text="Randomizes Canvas/Audio, masks GPU/hardware, restricts system font enumeration, and blocks speech/gamepad leaks." FontSize="11.5" Foreground="#94A3B8" Margin="0,0,0,8" TextWrapping="Wrap"/>
          <ComboBox x:Name="CmbFingerprint" Width="340" HorizontalAlignment="Left" Margin="0,0,0,12">
            <ComboBoxItem Content="Balanced FPP (Recommended - Canvas, Audio, Fonts, GPU)" Tag="balanced"/>
            <ComboBoxItem Content="Strict RFP + Letterboxing (Tor-level, UTC timezone)" Tag="strict"/>
            <ComboBoxItem Content="Minimal (Tracking protection only)" Tag="off"/>
          </ComboBox>

          <TextBlock Text="Hardening &amp; Performance" FontSize="14" FontWeight="SemiBold" Foreground="#F8FAFC" Margin="0,0,0,6"/>
          <CheckBox x:Name="ChkDisableWebgl" Content="Disable WebGL completely (blocks all 3D GPU fingerprinting)"/>
          <CheckBox x:Name="ChkHttpsOnly" Content="Enforce HTTPS-Only Mode globally"/>
          <CheckBox x:Name="ChkWebRtc" Content="WebRTC IP Leak Shield (prevent local network IP exposure)"/>
          <CheckBox x:Name="ChkRamCache" Content="RAM-Only Fast Cache (disable disk cache writes)"/>
          <CheckBox x:Name="ChkAutoUpdate" Content="Check for Aegis updates every 24 hours"/>
        </StackPanel>
      </TabItem>

      <TabItem Header="  Extensions Firewall  ">
        <Grid Margin="16">
          <Grid.RowDefinitions>
            <RowDefinition Height="Auto"/>
            <RowDefinition Height="Auto"/>
            <RowDefinition Height="*"/>
            <RowDefinition Height="Auto"/>
          </Grid.RowDefinitions>
          <StackPanel Grid.Row="0" Margin="0,0,0,10">
            <TextBlock Text="Extensions Internet Access Firewall" FontSize="14" FontWeight="SemiBold" Foreground="#F8FAFC"/>
            <TextBlock Text="Control which extensions can access the internet, restrict them to specific domains, or keep them strictly offline." FontSize="11.5" Foreground="#94A3B8" Margin="0,2,0,0" TextWrapping="Wrap"/>
          </StackPanel>
          <CheckBox x:Name="ChkQuarantine" Grid.Row="1" Content="Quarantine newly installed extensions (No Internet until approved)" Margin="0,0,0,10"/>
          <ListBox x:Name="LstExtensions" Grid.Row="2" Background="#0D121C" Foreground="#F1F5F9" BorderBrush="#243047" Margin="0,0,0,10"/>
          <StackPanel Grid.Row="3">
            <StackPanel Orientation="Horizontal" Margin="0,0,0,8">
              <TextBlock Text="Policy:" VerticalAlignment="Center" Margin="0,0,8,0" Foreground="#CBD5E1"/>
              <ComboBox x:Name="CmbExtMode" Width="190" Margin="0,0,10,0">
                <ComboBoxItem Content="No Internet (Offline)" Tag="offline"/>
                <ComboBoxItem Content="Selected Sites Only" Tag="allowlist"/>
                <ComboBoxItem Content="Trusted (Full Access)" Tag="trusted"/>
              </ComboBox>
              <TextBlock Text="Allowlist domains:" VerticalAlignment="Center" Margin="0,0,8,0" Foreground="#CBD5E1"/>
              <TextBox x:Name="TxtAllowlist" Width="210"/>
            </StackPanel>
            <Button x:Name="BtnUpdateExtRule" Content="Update Selected Extension Rule" HorizontalAlignment="Left"/>
          </StackPanel>
        </Grid>
      </TabItem>
    </TabControl>

    <DockPanel Grid.Row="2" Margin="0,12,0,0">
      <TextBlock x:Name="TxtStatus" Text="Profile: %LOCALAPPDATA%\Aegis\profile (isolated from existing Firefox)" Foreground="#94A3B8" FontSize="11.5" VerticalAlignment="Center"/>
      <StackPanel Orientation="Horizontal" DockPanel.Dock="Right" HorizontalAlignment="Right">
        <Button x:Name="BtnSave" Content="Save &amp; Sync Settings" Background="#0084FF" BorderBrush="#38BDF8" FontWeight="SemiBold" Margin="0,0,8,0"/>
        <Button x:Name="BtnClose" Content="Close"/>
      </StackPanel>
    </DockPanel>
  </Grid>
</Window>
"@

    $reader = New-Object System.Xml.XmlNodeReader $xaml
    $window = [Windows.Markup.XamlReader]::Load($reader)

    $CmbTheme = $window.FindName("CmbTheme")
    $CmbLayout = $window.FindName("CmbLayout")
    $CmbBookmarks = $window.FindName("CmbBookmarks")
    $CmbSearch = $window.FindName("CmbSearch")
    $CmbFingerprint = $window.FindName("CmbFingerprint")
    $ChkDisableWebgl = $window.FindName("ChkDisableWebgl")
    $ChkHttpsOnly = $window.FindName("ChkHttpsOnly")
    $ChkWebRtc = $window.FindName("ChkWebRtc")
    $ChkRamCache = $window.FindName("ChkRamCache")
    $ChkAutoUpdate = $window.FindName("ChkAutoUpdate")
    $ChkQuarantine = $window.FindName("ChkQuarantine")
    $LstExtensions = $window.FindName("LstExtensions")
    $CmbExtMode = $window.FindName("CmbExtMode")
    $TxtAllowlist = $window.FindName("TxtAllowlist")
    $TxtStatus = $window.FindName("TxtStatus")
    $TxtUpdateStatus = $window.FindName("TxtUpdateStatus")

    function Select-ComboByTag($cmb, $tag) {
        foreach ($item in $cmb.Items) {
            if ($item.Tag -eq $tag) { $cmb.SelectedItem = $item; return }
        }
        if ($cmb.Items.Count -gt 0) { $cmb.SelectedIndex = 0 }
    }

    Select-ComboByTag $CmbTheme ($cfgObj.theme_mode)
    Select-ComboByTag $CmbLayout ($cfgObj.layout_mode)
    Select-ComboByTag $CmbBookmarks ($cfgObj.bookmarks_bar)
    Select-ComboByTag $CmbSearch ($cfgObj.default_search)
    Select-ComboByTag $CmbFingerprint (if ($cfgObj.fingerprint_mode) { $cfgObj.fingerprint_mode } else { "balanced" })
    $ChkDisableWebgl.IsChecked = [bool]$cfgObj.disable_webgl
    $ChkHttpsOnly.IsChecked = [bool]$cfgObj.https_only
    $ChkWebRtc.IsChecked = [bool]$cfgObj.webrtc_protect
    $ChkRamCache.IsChecked = [bool]$cfgObj.ram_cache
    $ChkAutoUpdate.IsChecked = [bool]$cfgObj.auto_update_check
    $ChkQuarantine.IsChecked = [bool]$fwObj.quarantine_new_extensions

    $extTable = @{}
    if ($null -ne $fwObj -and $null -ne $fwObj.extensions) {
        foreach ($p in $fwObj.extensions.PSObject.Properties) {
            $al = @()
            if ($null -ne $p.Value.allowlist) { $al = @($p.Value.allowlist) }
            $extTable[$p.Name] = @{
                name      = [string]$p.Value.name
                mode      = [string]$p.Value.mode
                allowlist = $al
            }
        }
    }

    function Refresh-ExtList {
        $LstExtensions.Items.Clear()
        foreach ($k in ($extTable.Keys | Sort-Object)) {
            $e = $extTable[$k]
            $modeLabel = switch ($e.mode) {
                "offline"   { "NO INTERNET" }
                "allowlist" { "ALLOWLIST ($($e.allowlist -join ', '))" }
                default     { "TRUSTED" }
            }
            $item = New-Object System.Windows.Controls.ListBoxItem
            $item.Tag = $k
            $item.Content = "$($e.name)  [$k]  -  $modeLabel"
            $LstExtensions.Items.Add($item) | Out-Null
        }
        if ($LstExtensions.Items.Count -gt 0) { $LstExtensions.SelectedIndex = 0 }
    }

    $LstExtensions.Add_SelectionChanged({
        $sel = $LstExtensions.SelectedItem
        if ($null -eq $sel) { return }
        $id = [string]$sel.Tag
        $e = $extTable[$id]
        Select-ComboByTag $CmbExtMode $e.mode
        $TxtAllowlist.Text = ($e.allowlist -join ", ")
    })

    Refresh-ExtList

    $window.FindName("BtnUpdateExtRule").Add_Click({
        $sel = $LstExtensions.SelectedItem
        if ($null -eq $sel) { return }
        $id = [string]$sel.Tag
        $modeTag = [string]$CmbExtMode.SelectedItem.Tag
        $domains = @($TxtAllowlist.Text -split "," | ForEach-Object { $_.Trim() } | Where-Object { $_ })
        $extTable[$id].mode = $modeTag
        $extTable[$id].allowlist = $domains
        Refresh-ExtList
        $TxtStatus.Text = "Updated firewall rule for $id - click Save & Sync Settings to apply."
    })

    function Save-AllSettings {
        $newCfg = @{
            theme_mode        = [string]$CmbTheme.SelectedItem.Tag
            layout_mode       = [string]$CmbLayout.SelectedItem.Tag
            bookmarks_bar     = [string]$CmbBookmarks.SelectedItem.Tag
            default_search    = [string]$CmbSearch.SelectedItem.Tag
            fingerprint_mode  = [string]$CmbFingerprint.SelectedItem.Tag
            disable_webgl     = [bool]$ChkDisableWebgl.IsChecked
            https_only        = [bool]$ChkHttpsOnly.IsChecked
            webrtc_protect    = [bool]$ChkWebRtc.IsChecked
            ram_cache         = [bool]$ChkRamCache.IsChecked
            auto_update_check = [bool]$ChkAutoUpdate.IsChecked
            update_origin     = if ($cfgObj.update_origin) { [string]$cfgObj.update_origin } else { "https://goshawk-os.com" }
        }
        $newCfg | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $ConfigFile -Encoding UTF8

        $newFw = @{
            quarantine_new_extensions = [bool]$ChkQuarantine.IsChecked
            extensions                = $extTable
        }
        $newFw | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $FirewallFile -Encoding UTF8

        & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $CorePs1 -SyncOnly
        $TxtStatus.Text = "Saved and synced to Aegis profile. Restart Aegis if already open."
    }

    $window.FindName("BtnSave").Add_Click({ Save-AllSettings })
    $window.FindName("BtnLaunchAegis").Add_Click({
        Save-AllSettings
        Start-Process -FilePath (Join-Path $ScriptDir "Aegis.cmd")
    })
    $window.FindName("BtnLaunchIncognito").Add_Click({
        Save-AllSettings
        Start-Process -FilePath (Join-Path $ScriptDir "Aegis-Incognito.cmd")
    })
    $window.FindName("BtnShortcuts").Add_Click({
        & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $CorePs1 -CreateShortcuts
        $TxtStatus.Text = "Created Desktop and Start Menu shortcuts (no admin required)."
    })
    $window.FindName("BtnCheckUpdate").Add_Click({
        $TxtUpdateStatus.Text = "Checking goshawk-os.com..."
        $out = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $CorePs1 -CheckUpdate
        $TxtUpdateStatus.Text = ($out -join " ")
    })
    $window.FindName("BtnClose").Add_Click({ $window.Close() })

    $window.ShowDialog() | Out-Null
} catch {
    $msg = "Aegis Settings failed to open:`r`n`r`n$($_.Exception.Message)"
    Write-Host $msg -ForegroundColor Red
    try {
        Add-Type -AssemblyName PresentationFramework -ErrorAction SilentlyContinue
        [System.Windows.MessageBox]::Show($msg, "Aegis Settings Error", "OK", "Error") | Out-Null
    } catch {}
    exit 1
}
