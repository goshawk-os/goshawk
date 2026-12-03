cmake_minimum_required(VERSION 3.21)
project(AegisBrowser VERSION 2.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_AUTOMOC ON)
set(CMAKE_AUTORCC ON)
set(CMAKE_AUTOUIC ON)

find_package(Qt6 REQUIRED COMPONENTS
    Core
    Gui
    Widgets
    Network
    Svg
    WebEngineCore
    WebEngineWidgets
    WebChannel
)

set(AEGIS_SOURCES
    src/main.cpp
    src/AegisConfig.h
    src/AegisConfig.cpp
    src/AegisAdblock.h
    src/AegisAdblock.cpp
    src/AegisShields.h
    src/AegisShields.cpp
    src/AegisUpdater.h
    src/AegisUpdater.cpp
    src/AegisSchemeHandler.h
    src/AegisSchemeHandler.cpp
    src/AegisWindow.h
    src/AegisWindow.cpp
    resources/resources.qrc
)

if(WIN32)
    add_executable(aegis-browser WIN32 ${AEGIS_SOURCES} resources/aegis_win.rc)
    set_target_properties(aegis-browser PROPERTIES OUTPUT_NAME "Aegis")
else()
    add_executable(aegis-browser ${AEGIS_SOURCES})
endif()

target_compile_definitions(aegis-browser PRIVATE
    AEGIS_VERSION_STR="${PROJECT_VERSION}"
)

target_compile_options(aegis-browser PRIVATE
    $<$<CXX_COMPILER_ID:MSVC>:/utf-8>
)

target_link_libraries(aegis-browser PRIVATE
    Qt6::Core
    Qt6::Gui
    Qt6::Widgets
    Qt6::Network
    Qt6::Svg
    Qt6::WebEngineCore
    Qt6::WebEngineWidgets
    Qt6::WebChannel
)

if(UNIX AND NOT APPLE)
    include(GNUInstallDirs)
    install(TARGETS aegis-browser RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR})
    install(FILES resources/aegis.svg DESTINATION ${CMAKE_INSTALL_DATADIR}/icons/hicolor/scalable/apps)
endif()
